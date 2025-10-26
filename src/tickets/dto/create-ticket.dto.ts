import { TicketType } from '../model/ticket.model';

export class CreateTicketDto {
  type: TicketType;
  companyId: number;
}
