import { CsvService } from '@app/csv';
import { IBaseRepository } from '@app/repository/repository.interface';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import fs from 'fs';
import path from 'path';
import { Job, JobStatus, JobType } from '../model/job.model';

@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);
  constructor(
    @Inject('JobRepository')
    private readonly jobRepository: IBaseRepository<Job>,
    private readonly csvReader: CsvService,
  ) {}

  @Cron('*/30 * * * * *') // Every 30 seconds
  async processJobs(): Promise<void> {
    this.logger.debug('Processing scheduled jobs...');
    const jobs = await this.jobRepository.findAll({
      where: {
        status: [JobStatus.incoming],
      },
      order: [['createdAt', 'DESC']],
      limit: 5,
    });

    for (const job of jobs) {
      // Skip jobs that have exceeded max attempts
      if (job.attempts >= job.maxAttempts) {
        this.logger.warn(
          `Job ${job.jobId} has exceeded max attempts (${job.maxAttempts})`,
        );
        await this.failedJob(job, 'REACH_MAX_ATTEMPT');
        continue;
      }

      await this.processJob(job);
    }
  }

  private async processJob(job: Job): Promise<void> {
    this.logger.log(`Processing job: ${job.jobId} (${job.type})`);

    try {
      // Update job status to processing
      await this.attemptedJob(job);
      let result: Record<string, any>;

      // Handle different job types
      switch (job.type) {
        case JobType.reportGeneration:
          result = await this.processReportGeneration(job);
          break;
        default:
          throw new Error(`Unknown job type: ${job.type}`);
      }

      // Mark job as completed
      await this.completedJob(job);

      this.logger.log(`Job completed successfully: ${job.jobId}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      this.logger.error(
        `Job failed: ${job.jobId} - ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );

      // Mark job as failed
      await this.failedJob(job, errorMessage);
    }
  }

  private async processReportGeneration(
    job: Job,
  ): Promise<Record<string, any>> {
    this.logger.log(`Generating reports for job: ${job.jobId}`);

    const startTime = performance.now();
    const tmpDir = path.resolve(process.cwd(), 'tmp');

    // Ensure tmp directory exists
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    // Get all CSV files in the tmp directory
    const csvFiles = fs
      .readdirSync(tmpDir)
      .filter((file) => file.endsWith('.csv'))
      .map((file) => path.join(tmpDir, file));

    if (csvFiles.length === 0) {
      throw new Error('No CSV files found in tmp directory');
    }

    // Initialize report data structures
    const accountsData: Record<string, number> = {};
    const yearlyData: Record<string, Record<string, number>> = {};
    const fsData: Record<string, number> = {};

    // Process each CSV file
    for (const filePath of csvFiles) {
      try {
        const lines = await this.csvReader.getCSVData(filePath);
        const fileName = path.basename(filePath, '.csv');

        // Extract year-month from filename (e.g., "2023-01")
        const [year, month] = fileName.split('-');

        if (!year || !month) {
          this.logger.warn(`Skipping file with invalid format: ${fileName}`);
          continue;
        }

        // Process each line in the CSV
        for (let i = 1; i < lines.length; i++) {
          // Skip header
          const line = lines[i];
          if (!line.trim()) continue;

          const columns = line.split(',').map((col) => col.trim());
          if (columns.length < 3) continue;

          const [account, type, amountStr] = columns;
          const amount = parseFloat(amountStr) || 0;

          // Accounts report - aggregate by account
          accountsData[account] = (accountsData[account] || 0) + amount;

          // Yearly report - aggregate by year and account
          if (!yearlyData[year]) {
            yearlyData[year] = {};
          }
          yearlyData[year][account] = (yearlyData[year][account] || 0) + amount;

          // Financial statements report - aggregate by type
          fsData[type] = (fsData[type] || 0) + amount;
        }
      } catch (error) {
        this.logger.error(`Error processing file ${filePath}:`, error);
        // Continue processing other files
      }
    }

    // Generate report files
    const reportsDir = path.resolve(process.cwd(), 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    // Generate accounts.csv
    const accountsCSV = [
      'Account,Total Amount',
      ...Object.entries(accountsData).map(
        ([account, amount]) => `${account},${amount.toFixed(2)}`,
      ),
    ].join('\n');

    const accountsPath = path.join(reportsDir, 'accounts.csv');
    fs.writeFileSync(accountsPath, accountsCSV);

    // Generate yearly.csv
    const yearlyCSV = [
      'Year,Account,Total Amount',
      ...Object.entries(yearlyData).flatMap(([year, accounts]) =>
        Object.entries(accounts).map(
          ([account, amount]) => `${year},${account},${amount.toFixed(2)}`,
        ),
      ),
    ].join('\n');

    const yearlyPath = path.join(reportsDir, 'yearly.csv');
    fs.writeFileSync(yearlyPath, yearlyCSV);

    // Generate fs.csv (financial statements)
    const fsCSV = [
      'Type,Total Amount',
      ...Object.entries(fsData).map(
        ([type, amount]) => `${type},${amount.toFixed(2)}`,
      ),
    ].join('\n');

    const fsPath = path.join(reportsDir, 'fs.csv');
    fs.writeFileSync(fsPath, fsCSV);

    const endTime = performance.now();
    const totalTime = ((endTime - startTime) / 1000).toFixed(2);

    const result = {
      accountsReportPath: accountsPath,
      yearlyReportPath: yearlyPath,
      fsReportPath: fsPath,
      totalProcessingTime: `${totalTime}s`,
      filesProcessed: csvFiles.length,
      recordsProcessed: {
        accounts: Object.keys(accountsData).length,
        yearly: Object.keys(yearlyData).length,
        fs: Object.keys(fsData).length,
      },
    };

    this.logger.log(`Reports generated successfully in ${totalTime}s`);
    return result;
  }

  private async attemptedJob(job: Job): Promise<void> {
    await this.jobRepository.update(
      {
        status: JobStatus.processing,
        attempts: job.attempts + 1,
        startedAt: new Date(),
      },
      {
        where: {
          id: job.id,
        },
      },
    );
  }

  private async completedJob(job: Job): Promise<void> {
    await this.jobRepository.update(
      {
        status: JobStatus.completed,
        completedAt: new Date(),
        error: undefined,
      },
      {
        where: {
          id: job.id,
        },
      },
    );
  }

  private async failedJob(job: Job, errorMessage: string): Promise<void> {
    await this.jobRepository.update(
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
  }
}
