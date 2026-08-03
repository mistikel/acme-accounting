import { CsvModule } from '@app/csv';
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Job } from './model/job.model';
import { ReportsController } from './reports.controller';
import { JobRepository } from './repository/tickets.repository';
import { ReportsService } from './service/reports.service';
import { TaskService } from './service/task.service';

@Module({
  imports: [CsvModule, SequelizeModule.forFeature([Job])],
  providers: [
    TaskService,
    ReportsService,
    {
      provide: 'JobRepository',
      useClass: JobRepository,
    },
  ],
  controllers: [ReportsController],
  exports: [TaskService],
})
export class ReportsModule {}
