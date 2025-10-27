import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ReportsService } from './service/reports.service';

@Controller('api/v1/reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get()
  report() {
    return {
      'accounts.csv': this.reportsService.state('accounts'),
      'yearly.csv': this.reportsService.state('yearly'),
      'fs.csv': this.reportsService.state('fs'),
    };
  }

  @Post('async')
  @HttpCode(202)
  async generateAsync() {
    const jobId = await this.reportsService.createJob();
    return {
      jobId,
      message: 'Report generation started',
      status: 'queued',
    };
  }

  // Get status of a specific job
  @Get('jobs/:jobId')
  async getJobStatus(@Param('jobId') jobId: string) {
    const job = await this.reportsService.getJobStatus(jobId);
    if (!job) {
      return { error: 'Job not found' };
    }
    return {
      jobId: job.jobId,
      status: job.status,
      type: job.type,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      error: job.error,
    };
  }

  // List all jobs
  @Get('jobs')
  async getAllJobs() {
    const jobs = await this.reportsService.getAllJobs();
    return jobs.map((job) => ({
      jobId: job.jobId,
      status: job.status,
      type: job.type,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      error: job.error,
    }));
  }

  @Post()
  @HttpCode(201)
  generate() {
    this.reportsService.accounts();
    this.reportsService.yearly();
    this.reportsService.fs();
    return { message: 'finished' };
  }
}
