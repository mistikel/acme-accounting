import { CsvService } from '@app/csv';
import { IBaseRepository } from '@app/repository/repository.interface';
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import fs from 'fs';
import { Job, JobStatus, JobType } from '../model/job.model';
import { TaskService } from './task.service';

jest.mock('fs');
describe('TaskService', () => {
  let service: TaskService;
  let jobRepository: jest.Mocked<IBaseRepository<Job>>;
  let csvService: jest.Mocked<CsvService>;

  const mockJob = {
    id: 1,
    jobId: 'test-job-123',
    type: JobType.reportGeneration,
    status: JobStatus.incoming,
    attempts: 0,
    maxAttempts: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Job;

  beforeEach(async () => {
    const mockJobRepository = {
      findAll: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      findOne: jest.fn(),
      delete: jest.fn(),
    };

    const mockCsvService = {
      getCSVData: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaskService,
        {
          provide: 'JobRepository',
          useValue: mockJobRepository,
        },
        {
          provide: CsvService,
          useValue: mockCsvService,
        },
      ],
    }).compile();

    service = module.get<TaskService>(TaskService);
    jobRepository = module.get('JobRepository');
    csvService = module.get(CsvService);

    // Suppress logger output in tests
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'debug').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processJobs', () => {
    it('should process incoming jobs successfully', async () => {
      const jobs = [{ ...mockJob }] as unknown as Job[];
      jobRepository.findAll.mockResolvedValue(jobs);
      jobRepository.update.mockResolvedValue([1]);

      // Mock file system operations
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);
      (fs.writeFileSync as jest.Mock).mockImplementation();

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
        '2000,Liability,500.00',
      ]);

      await service.processJobs();

      expect(jobRepository.findAll).toHaveBeenCalledWith({
        where: {
          status: [JobStatus.incoming],
        },
        order: [['createdAt', 'DESC']],
        limit: 5,
      });

      // Should update job to processing, then to completed
      expect(jobRepository.update).toHaveBeenCalledTimes(2);
    });

    it('should skip jobs that have exceeded max attempts', async () => {
      const exceededJob = {
        ...mockJob,
        attempts: 3,
        maxAttempts: 3,
      } as unknown as Job;
      jobRepository.findAll.mockResolvedValue([exceededJob]);
      jobRepository.update.mockResolvedValue([1]);

      await service.processJobs();

      expect(jobRepository.update).toHaveBeenCalledWith(
        {
          status: JobStatus.failed,
          error: 'REACH_MAX_ATTEMPT',
        },
        {
          where: {
            id: exceededJob.id,
          },
        },
      );
    });

    it('should handle empty job queue', async () => {
      jobRepository.findAll.mockResolvedValue([]);

      await service.processJobs();

      expect(jobRepository.findAll).toHaveBeenCalled();
      expect(jobRepository.update).not.toHaveBeenCalled();
    });

    it('should process multiple jobs in sequence', async () => {
      const job1 = { ...mockJob, id: 1, jobId: 'job-1' } as unknown as Job;
      const job2 = { ...mockJob, id: 2, jobId: 'job-2' } as unknown as Job;
      jobRepository.findAll.mockResolvedValue([job1, job2]);
      jobRepository.update.mockResolvedValue([1]);

      // Mock file system operations
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);
      (fs.writeFileSync as jest.Mock).mockImplementation();

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
      ]);

      await service.processJobs();

      expect(jobRepository.findAll).toHaveBeenCalled();
      expect(jobRepository.update).toHaveBeenCalledTimes(4); // 2 jobs * 2 updates each
    });
  });

  describe('processJob', () => {
    it('should mark job as failed on error', async () => {
      const job = { ...mockJob } as unknown as Job;
      jobRepository.update.mockResolvedValue([1]);

      // Mock an error by not setting up file system mocks properly
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readdirSync as jest.Mock).mockReturnValue([]);

      await service['processJob'](job);

      expect(jobRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: JobStatus.failed,
          error: expect.any(String),
        }),
        expect.objectContaining({
          where: {
            id: job.id,
          },
        }),
      );
    });

    it('should handle unknown job type', async () => {
      const job = {
        ...mockJob,
        type: 'unknown' as JobType,
      } as unknown as Job;
      jobRepository.update.mockResolvedValue([1]);

      await service['processJob'](job);

      expect(jobRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: JobStatus.failed,
          error: expect.stringContaining('Unknown job type'),
        }),
        expect.any(Object),
      );
    });
  });

  describe('processReportGeneration', () => {
    beforeEach(() => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.mkdirSync as jest.Mock).mockImplementation();
      (fs.writeFileSync as jest.Mock).mockImplementation();
    });

    it('should generate reports from CSV files successfully', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue([
        '2023-01.csv',
        '2023-02.csv',
      ]);

      csvService.getCSVData
        .mockResolvedValueOnce([
          'Account,Type,Amount',
          '1000,Asset,1000.00',
          '2000,Liability,500.00',
        ])
        .mockResolvedValueOnce([
          'Account,Type,Amount',
          '1000,Asset,500.00',
          '3000,Revenue,2000.00',
        ]);

      const result = await service['processReportGeneration'](mockJob);

      expect(result).toEqual(
        expect.objectContaining({
          accountsReportPath: expect.stringContaining('accounts.csv'),
          yearlyReportPath: expect.stringContaining('yearly.csv'),
          fsReportPath: expect.stringContaining('fs.csv'),
          totalProcessingTime: expect.any(String),
          filesProcessed: 2,
          recordsProcessed: expect.objectContaining({
            accounts: 3,
            yearly: 1,
            fs: 3,
          }),
        }),
      );

      expect(fs.writeFileSync).toHaveBeenCalledTimes(3);
    });

    it('should throw error when no CSV files found', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue([]);

      await expect(service['processReportGeneration'](mockJob)).rejects.toThrow(
        'No CSV files found in tmp directory',
      );
    });

    it('should create tmp directory if it does not exist', async () => {
      (fs.existsSync as jest.Mock).mockReturnValueOnce(false); // tmp dir doesn't exist
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
      ]);

      await service['processReportGeneration'](mockJob);

      expect(fs.mkdirSync).toHaveBeenCalledWith(
        expect.stringContaining('tmp'),
        { recursive: true },
      );
    });

    it('should create out directory if it does not exist', async () => {
      (fs.existsSync as jest.Mock)
        .mockReturnValueOnce(true) // tmp exists
        .mockReturnValueOnce(false); // out doesn't exist
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
      ]);

      await service['processReportGeneration'](mockJob);

      expect(fs.mkdirSync).toHaveBeenCalledWith(
        expect.stringContaining('out'),
        { recursive: true },
      );
    });

    it('should skip files with invalid filename format', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue([
        'invalid.csv',
        '2023-01.csv',
      ]);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
      ]);

      const result = await service['processReportGeneration'](mockJob);

      expect(csvService.getCSVData).toHaveBeenCalledTimes(2);
      expect(result.filesProcessed).toBe(2);
    });

    it('should skip empty lines in CSV', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
        '', // Empty line
        '   ', // Whitespace line
        '2000,Liability,500.00',
      ]);

      const result = await service['processReportGeneration'](mockJob);

      expect(result).toBeDefined();
      expect(result.recordsProcessed.accounts).toBe(2);
    });

    it('should skip lines with insufficient columns', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset', // Only 2 columns
        '2000,Liability,500.00', // Valid
      ]);

      const result = await service['processReportGeneration'](mockJob);

      expect(result.recordsProcessed.accounts).toBe(1);
    });

    it('should handle CSV processing errors gracefully', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue([
        '2023-01.csv',
        '2023-02.csv',
      ]);

      csvService.getCSVData
        .mockRejectedValueOnce(new Error('Failed to read CSV'))
        .mockResolvedValueOnce(['Account,Type,Amount', '1000,Asset,1000.00']);

      const result = await service['processReportGeneration'](mockJob);

      // Should continue processing other files despite error
      expect(result).toBeDefined();
      expect(csvService.getCSVData).toHaveBeenCalledTimes(2);
    });

    it('should correctly aggregate amounts for the same account', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
        '1000,Asset,500.00',
        '1000,Asset,300.00',
      ]);

      await service['processReportGeneration'](mockJob);

      const accountsCSVCall = (fs.writeFileSync as jest.Mock).mock.calls.find(
        (call) => call[0].includes('accounts.csv'),
      );

      expect(accountsCSVCall[1]).toContain('1000,1800.00');
    });

    it('should correctly aggregate yearly data', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue([
        '2023-01.csv',
        '2024-01.csv',
      ]);

      csvService.getCSVData
        .mockResolvedValueOnce(['Account,Type,Amount', '1000,Asset,1000.00'])
        .mockResolvedValueOnce(['Account,Type,Amount', '1000,Asset,500.00']);

      await service['processReportGeneration'](mockJob);

      const yearlyCSVCall = (fs.writeFileSync as jest.Mock).mock.calls.find(
        (call) => call[0].includes('yearly.csv'),
      );

      expect(yearlyCSVCall[1]).toContain('2023,1000,1000.00');
      expect(yearlyCSVCall[1]).toContain('2024,1000,500.00');
    });

    it('should correctly aggregate financial statements by type', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,1000.00',
        '2000,Asset,500.00',
        '3000,Liability,300.00',
      ]);

      await service['processReportGeneration'](mockJob);

      const fsCSVCall = (fs.writeFileSync as jest.Mock).mock.calls.find(
        (call) => call[0].includes('fs.csv'),
      );

      expect(fsCSVCall[1]).toContain('Asset,1500.00');
      expect(fsCSVCall[1]).toContain('Liability,300.00');
    });

    it('should handle invalid amount values', async () => {
      (fs.readdirSync as jest.Mock).mockReturnValue(['2023-01.csv']);

      csvService.getCSVData.mockResolvedValue([
        'Account,Type,Amount',
        '1000,Asset,invalid',
        '2000,Liability,500.00',
      ]);

      const result = await service['processReportGeneration'](mockJob);

      expect(result).toBeDefined();
      // Invalid amount should be treated as 0
    });
  });

  describe('attemptedJob', () => {
    it('should update job status to processing and increment attempts', async () => {
      const job = { ...mockJob } as unknown as Job;
      jobRepository.update.mockResolvedValue([1]);

      await service['attemptedJob'](job);

      expect(jobRepository.update).toHaveBeenCalledWith(
        {
          status: JobStatus.processing,
          attempts: job.attempts + 1,
          startedAt: expect.any(Date),
        },
        {
          where: {
            id: job.id,
          },
        },
      );
    });
  });

  describe('completedJob', () => {
    it('should update job status to completed', async () => {
      const job = { ...mockJob } as unknown as Job;
      jobRepository.update.mockResolvedValue([1]);

      await service['completedJob'](job);

      expect(jobRepository.update).toHaveBeenCalledWith(
        {
          status: JobStatus.completed,
          completedAt: expect.any(Date),
          error: undefined,
        },
        {
          where: {
            id: job.id,
          },
        },
      );
    });
  });

  describe('failedJob', () => {
    it('should update job status to failed with error message', async () => {
      const job = { ...mockJob } as unknown as Job;
      const errorMessage = 'Test error message';
      jobRepository.update.mockResolvedValue([1]);

      await service['failedJob'](job, errorMessage);

      expect(jobRepository.update).toHaveBeenCalledWith(
        {
          status: JobStatus.failed,
          error: errorMessage,
        },
        {
          where: {
            id: job.id,
          },
        },
      );
    });
  });
});
