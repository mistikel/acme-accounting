import { CreateTicketDto } from '../dto/create-ticket.dto';
import { TicketDto } from '../dto/ticket.dto';
import { Ticket } from '../model/ticket.model';

export interface ITicketService {
  findAll(): Promise<Ticket[]>;
  create(dto: CreateTicketDto): Promise<TicketDto>;
}
