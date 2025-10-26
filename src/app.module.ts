import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { DbModule } from './db.module';
import { HealthcheckController } from './healthcheck/healthcheck.controller';
import { ReportsModule } from './reports/reports.module';
import { TicketsModule } from './tickets/tickets.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    DbModule,
    TicketsModule,
    ReportsModule,
    ReportsModule,
  ],
  controllers: [HealthcheckController],
})
export class AppModule {}
