import { BaseRepository } from '@app/repository/base.repository';
import { Injectable } from '@nestjs/common';
import { User } from '../model/user.model';

@Injectable()
export class UserRepository extends BaseRepository<User> {
  constructor() {
    super(User);
  }
}
