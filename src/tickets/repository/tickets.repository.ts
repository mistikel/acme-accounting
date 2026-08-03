import { BaseRepository } from '@app/repository/base.repository';
import { Injectable } from '@nestjs/common';
import { Ticket } from '../model/ticket.model';

@Injectable()
export class TicketsRepository extends BaseRepository<Ticket> {
  constructor() {
    super(Ticket);
  }
}
