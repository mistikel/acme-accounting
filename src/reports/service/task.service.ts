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

  @Cron('*/10 * * * * *') // Every 10 seconds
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

      // Handle different job types
      switch (job.type) {
        case JobType.reportGeneration:
          await this.processReportGeneration(job);
          break;
        default: {
          throw new Error(`Unknown job type: ${String(job.type)}`);
        }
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
    const accountBalances: Record<string, number> = {};
    const cashByYear: Record<string, number> = {};

    // Define FS categories matching old code
    const categories = {
      'Income Statement': {
        Revenues: ['Sales Revenue'],
        Expenses: [
          'Cost of Goods Sold',
          'Salaries Expense',
          'Rent Expense',
          'Utilities Expense',
          'Interest Expense',
          'Tax Expense',
        ],
      },
      'Balance Sheet': {
        Assets: [
          'Cash',
          'Accounts Receivable',
          'Inventory',
          'Fixed Assets',
          'Prepaid Expenses',
        ],
        Liabilities: [
          'Accounts Payable',
          'Loan Payable',
          'Sales Tax Payable',
          'Accrued Liabilities',
          'Unearned Revenue',
          'Dividends Payable',
        ],
        Equity: ['Common Stock', 'Retained Earnings'],
      },
    };

    // Initialize balances for FS report
    const fsBalances: Record<string, number> = {};
    for (const section of Object.values(categories)) {
      for (const group of Object.values(section)) {
        for (const account of group) {
          fsBalances[account] = 0;
        }
      }
    }

    // Process each CSV file
    for (const filePath of csvFiles) {
      try {
        const lines = await this.csvReader.getCSVData(filePath);

        // Process each line in the CSV (CSV format: date,account,description,debit,credit)
        for (const line of lines) {
          if (!line.trim()) continue;

          const columns = line.split(',');
          if (columns.length < 5) continue;

          const date = columns[0];
          const account = columns[1];
          const debit = columns[3];
          const credit = columns[4];

          const debitAmount = parseFloat(debit) || 0;
          const creditAmount = parseFloat(credit) || 0;
          const balance = debitAmount - creditAmount;

          // Accounts report - aggregate by account
          if (!accountBalances[account]) {
            accountBalances[account] = 0;
          }
          accountBalances[account] += balance;

          // Yearly report - aggregate only Cash account by year
          if (account === 'Cash') {
            const year = new Date(date).getFullYear();
            if (!cashByYear[year]) {
              cashByYear[year] = 0;
            }
            cashByYear[year] += balance;
          }

          // Financial statements report - aggregate by account if in categories
          if (Object.prototype.hasOwnProperty.call(fsBalances, account)) {
            fsBalances[account] += balance;
          }
        }
      } catch (error) {
        this.logger.error(`Error processing file ${filePath}:`, error);
        // Continue processing other files
      }
    }

    // Generate report files
    const reportsDir = path.resolve(process.cwd(), 'out');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    // Generate accounts.csv
    const accountsOutput = ['Account,Balance'];
    for (const [account, balance] of Object.entries(accountBalances)) {
      accountsOutput.push(`${account},${balance.toFixed(2)}`);
    }
    const accountsPath = path.join(reportsDir, 'accounts.csv');
    fs.writeFileSync(accountsPath, accountsOutput.join('\n'));

    // Generate yearly.csv
    const yearlyOutput = ['Financial Year,Cash Balance'];
    Object.keys(cashByYear)
      .sort()
      .forEach((year) => {
        yearlyOutput.push(`${year},${cashByYear[year].toFixed(2)}`);
      });
    const yearlyPath = path.join(reportsDir, 'yearly.csv');
    fs.writeFileSync(yearlyPath, yearlyOutput.join('\n'));

    // Generate fs.csv (financial statements)
    const fsOutput: string[] = [];
    fsOutput.push('Basic Financial Statement');
    fsOutput.push('');
    fsOutput.push('Income Statement');
    let totalRevenue = 0;
    let totalExpenses = 0;
    for (const account of categories['Income Statement']['Revenues']) {
      const value = fsBalances[account] || 0;
      fsOutput.push(`${account},${value.toFixed(2)}`);
      totalRevenue += value;
    }
    for (const account of categories['Income Statement']['Expenses']) {
      const value = fsBalances[account] || 0;
      fsOutput.push(`${account},${value.toFixed(2)}`);
      totalExpenses += value;
    }
    fsOutput.push(`Net Income,${(totalRevenue - totalExpenses).toFixed(2)}`);
    fsOutput.push('');
    fsOutput.push('Balance Sheet');
    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;
    fsOutput.push('Assets');
    for (const account of categories['Balance Sheet']['Assets']) {
      const value = fsBalances[account] || 0;
      fsOutput.push(`${account},${value.toFixed(2)}`);
      totalAssets += value;
    }
    fsOutput.push(`Total Assets,${totalAssets.toFixed(2)}`);
    fsOutput.push('');
    fsOutput.push('Liabilities');
    for (const account of categories['Balance Sheet']['Liabilities']) {
      const value = fsBalances[account] || 0;
      fsOutput.push(`${account},${value.toFixed(2)}`);
      totalLiabilities += value;
    }
    fsOutput.push(`Total Liabilities,${totalLiabilities.toFixed(2)}`);
    fsOutput.push('');
    fsOutput.push('Equity');
    for (const account of categories['Balance Sheet']['Equity']) {
      const value = fsBalances[account] || 0;
      fsOutput.push(`${account},${value.toFixed(2)}`);
      totalEquity += value;
    }
    fsOutput.push(
      `Retained Earnings (Net Income),${(totalRevenue - totalExpenses).toFixed(2)}`,
    );
    totalEquity += totalRevenue - totalExpenses;
    fsOutput.push(`Total Equity,${totalEquity.toFixed(2)}`);
    fsOutput.push('');
    fsOutput.push(
      `Assets = Liabilities + Equity, ${totalAssets.toFixed(2)} = ${(totalLiabilities + totalEquity).toFixed(2)}`,
    );
    const fsPath = path.join(reportsDir, 'fs.csv');
    fs.writeFileSync(fsPath, fsOutput.join('\n'));

    const endTime = performance.now();
    const totalTime = ((endTime - startTime) / 1000).toFixed(2);

    const result = {
      accountsReportPath: accountsPath,
      yearlyReportPath: yearlyPath,
      fsReportPath: fsPath,
      totalProcessingTime: `${totalTime}s`,
      filesProcessed: csvFiles.length,
      recordsProcessed: {
        accounts: Object.keys(accountBalances).length,
        yearly: Object.keys(cashByYear).length,
        fs: Object.keys(fsBalances).length,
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
