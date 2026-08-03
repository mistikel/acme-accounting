import {
  TicketCategory,
  TicketStatus,
  TicketType,
} from '../model/ticket.model';

export interface TicketDto {
  id: number;
  type: TicketType;
  companyId: number;
  assigneeId: number;
  status: TicketStatus;
  category: TicketCategory;
}
