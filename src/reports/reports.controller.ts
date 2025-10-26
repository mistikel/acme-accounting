import { Controller, Get, HttpCode, Post } from '@nestjs/common';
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

  @Post()
  @HttpCode(201)
  generate() {
    this.reportsService.accounts();
    this.reportsService.yearly();
    this.reportsService.fs();
    return { message: 'finished' };
  }
}
