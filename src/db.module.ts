import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { SequelizeModuleOptions } from '@nestjs/sequelize/dist/interfaces/sequelize-options.interface';
import dbConfig from '../db/config/config.json';
import { Job } from './reports/model/job.model';
import { Company } from './tickets/model/company.model';
import { Ticket } from './tickets/model/ticket.model';
import { User } from './tickets/model/user.model';

const devConfig = dbConfig.development as SequelizeModuleOptions;
const testConfig = dbConfig.test as SequelizeModuleOptions;

const config = process.env.NODE_ENV === 'test' ? testConfig : devConfig;

@Module({
  imports: [
    SequelizeModule.forRoot({
      ...config,
      models: [Company, User, Ticket, Job],
    }),
  ],
})
export class DbModule {}
