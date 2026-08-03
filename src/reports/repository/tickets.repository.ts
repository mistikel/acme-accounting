import { BaseRepository } from '@app/repository/base.repository';
import { Injectable } from '@nestjs/common';
import { Job } from '../model/job.model';

@Injectable()
export class JobRepository extends BaseRepository<Job> {
  constructor() {
    super(Job);
  }
}
