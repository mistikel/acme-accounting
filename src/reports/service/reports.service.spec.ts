import { BaseRepository } from '@app/repository/base.repository';
import { Test, TestingModule } from '@nestjs/testing';
import { v4 as uuidv4 } from 'uuid';
import { Job } from '../model/job.model';
import { ReportsService } from './reports.service';

jest.mock('uuid');

describe('ReportsService', () => {
  let service: ReportsService;
  let jobRepo: jest.Mocked<BaseRepository<Job>>;

  beforeEach(async () => {
    const mockJobRepo = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: 'JobRepository',
          useValue: mockJobRepo,
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
    jobRepo = module.get('JobRepository');
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createJob', () => {
    it('should create a job with correct parameters', async () => {
      const mockJobId = 'test-uuid-123';
      (uuidv4 as jest.Mock).mockReturnValue(mockJobId);

      const mockCreatedJob = {
        id: 1,
        jobId: mockJobId,
        status: 'incoming',
        attempts: 0,
        maxAttampts: 3,
        type: 'report_generation',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as Job;

      jobRepo.create.mockResolvedValue(mockCreatedJob);

      const result = await service.createJob();

      expect(jobRepo.create).toHaveBeenCalledWith({
        jobId: mockJobId,
        status: 'incoming',
        attempts: 0,
        maxAttampts: 3,
        type: 'report_generation',
      });
      expect(result).toBe(mockJobId);
    });

    it('should return the generated jobId', async () => {
      const mockJobId = 'another-uuid-456';
      (uuidv4 as jest.Mock).mockReturnValue(mockJobId);

      const mockCreatedJob = {} as unknown as Job;
      jobRepo.create.mockResolvedValue(mockCreatedJob);

      const result = await service.createJob();

      expect(result).toBe(mockJobId);
    });

    it('should throw error if job creation fails', async () => {
      const mockError = new Error('Database error');
      jobRepo.create.mockRejectedValue(mockError);

      await expect(service.createJob()).rejects.toThrow('Database error');
      expect(jobRepo.create).toHaveBeenCalled();
    });
  });

  describe('getJobStatus', () => {
    it('should return job when found', async () => {
      const mockJobId = 'test-job-123';
      const mockJob = {
        id: 1,
        jobId: mockJobId,
        status: 'processing',
        attempts: 1,
        type: 'report_generation',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as Job;

      jobRepo.findOne.mockResolvedValue(mockJob);

      const result = await service.getJobStatus(mockJobId);

      expect(jobRepo.findOne).toHaveBeenCalledWith({
        where: { jobId: mockJobId },
      });
      expect(result).toEqual(mockJob);
    });

    it('should return null when job not found', async () => {
      const mockJobId = 'non-existent-job';
      jobRepo.findOne.mockResolvedValue(null);

      const result = await service.getJobStatus(mockJobId);

      expect(jobRepo.findOne).toHaveBeenCalledWith({
        where: { jobId: mockJobId },
      });
      expect(result).toBeNull();
    });

    it('should handle different job statuses', async () => {
      const mockJobId = 'test-job-456';
      const completedJob = {
        id: 2,
        jobId: mockJobId,
        status: 'completed',
        attempts: 1,
        type: 'report_generation',
        completedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as Job;

      jobRepo.findOne.mockResolvedValue(completedJob);

      const result = await service.getJobStatus(mockJobId);

      expect(result?.status).toBe('completed');
      expect(result?.completedAt).toBeDefined();
    });

    it('should throw error if database query fails', async () => {
      const mockError = new Error('Database connection error');
      jobRepo.findOne.mockRejectedValue(mockError);

      await expect(service.getJobStatus('any-id')).rejects.toThrow(
        'Database connection error',
      );
    });
  });

  describe('getAllJobs', () => {
    it('should return all jobs ordered by createdAt DESC with limit 100', async () => {
      const mockJobs = [
        {
          id: 3,
          jobId: 'job-3',
          status: 'completed',
          attempts: 1,
          type: 'report_generation',
          createdAt: new Date('2024-01-03'),
          updatedAt: new Date(),
        },
        {
          id: 2,
          jobId: 'job-2',
          status: 'processing',
          attempts: 1,
          type: 'report_generation',
          createdAt: new Date('2024-01-02'),
          updatedAt: new Date(),
        },
        {
          id: 1,
          jobId: 'job-1',
          status: 'incoming',
          attempts: 0,
          type: 'report_generation',
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date(),
        },
      ] as unknown as Job[];

      jobRepo.findAll.mockResolvedValue(mockJobs);

      const result = await service.getAllJobs();

      expect(jobRepo.findAll).toHaveBeenCalledWith({
        order: [['createdAt', 'DESC']],
        limit: 100,
      });
      expect(result).toEqual(mockJobs);
      expect(result).toHaveLength(3);
    });

    it('should return empty array when no jobs exist', async () => {
      jobRepo.findAll.mockResolvedValue([]);

      const result = await service.getAllJobs();

      expect(jobRepo.findAll).toHaveBeenCalledWith({
        order: [['createdAt', 'DESC']],
        limit: 100,
      });
      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });

    it('should handle jobs with different statuses', async () => {
      const mockJobs = [
        {
          id: 1,
          jobId: 'job-completed',
          status: 'completed',
          attempts: 1,
          type: 'report_generation',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 2,
          jobId: 'job-failed',
          status: 'failed',
          attempts: 3,
          type: 'report_generation',
          error: 'Some error',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 3,
          jobId: 'job-incoming',
          status: 'incoming',
          attempts: 0,
          type: 'report_generation',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ] as unknown as Job[];

      jobRepo.findAll.mockResolvedValue(mockJobs);

      const result = await service.getAllJobs();

      expect(result).toHaveLength(3);
      expect(result[0].status).toBe('completed');
      expect(result[1].status).toBe('failed');
      expect(result[2].status).toBe('incoming');
    });

    it('should throw error if database query fails', async () => {
      const mockError = new Error('Database error');
      jobRepo.findAll.mockRejectedValue(mockError);

      await expect(service.getAllJobs()).rejects.toThrow('Database error');
    });
  });
});
