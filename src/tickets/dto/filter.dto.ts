import { TicketStatus, TicketType } from '../model/ticket.model';
import { UserRole } from '../model/user.model';

export interface TicketSearchFilter {
  companyId?: number;
  type?: TicketType;
  status?: TicketStatus;
  assigneeId?: number;
}

export interface UserSearchFilter {
  companyId: number;
  role: UserRole;
}
