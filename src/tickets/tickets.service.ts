import { IBaseRepository } from '@app/repository/repository.interface';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { WhereOptions } from 'sequelize';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { TicketSearchFilter, UserSearchFilter } from './dto/filter.dto';
import { TicketDto } from './dto/ticket.dto';
import { ITicketService } from './interface/ticket.interface.service';
import { Company } from './model/company.model';
import {
  Ticket,
  TicketCategory,
  TicketStatus,
  TicketType,
} from './model/ticket.model';
import { User, UserRole } from './model/user.model';

@Injectable()
export class TicketsService implements ITicketService {
  constructor(
    @Inject('TicketRepository')
    private readonly ticketRepository: IBaseRepository<Ticket>,
    @Inject('UserRepository')
    private readonly userRepository: IBaseRepository<User>,
  ) {}
  async findAll(): Promise<Ticket[]> {
    return this.ticketRepository.findAll({ include: [Company, User] });
  }
  async create(dto: CreateTicketDto): Promise<TicketDto> {
    const { type, companyId } = dto;

    await this.validateTicketCreation(type, companyId);

    // For strikeOff tickets, resolve all other active tickets first
    if (type === TicketType.strikeOff) {
      await this.resolveAllActiveTickets(companyId);
    }

    const category = this.getTicketCategory(type);
    const assignee = await this.findAssigneeForTicket(type, companyId);

    // Create the ticket
    const ticket = await this.ticketRepository.create({
      companyId,
      assigneeId: assignee.id,
      category,
      type,
      status: TicketStatus.open,
    });

    // Return DTO
    return {
      id: ticket.id,
      type: ticket.type,
      assigneeId: ticket.assigneeId,
      status: ticket.status,
      category: ticket.category,
      companyId: ticket.companyId,
    };
  }

  private getPrimaryUserRole(type: TicketType): UserRole {
    switch (type) {
      case TicketType.managementReport:
        return UserRole.accountant;
      case TicketType.registrationAddressChange:
        return UserRole.corporateSecretary;
      case TicketType.strikeOff:
        return UserRole.director;
      default:
        // This should never happen with proper TypeScript usage
        throw new Error(`Unknown ticket type: ${String(type)}`);
    }
  }

  private async findAssigneeForTicket(
    type: TicketType,
    companyId: number,
  ): Promise<User> {
    const primaryRole = this.getPrimaryUserRole(type);
    const assignees = await this.findUsersByFilter({
      companyId,
      role: primaryRole,
    });

    // Handle fallback logic for registrationAddressChange
    if (type === TicketType.registrationAddressChange && !assignees.length) {
      return this.findDirectorFallback(companyId, primaryRole);
    }

    if (!assignees.length) {
      throw new ConflictException(
        `Cannot find user with role ${primaryRole} to create a ticket`,
      );
    }

    // Validate multiple user constraints
    this.validateMultipleUserConstraints(primaryRole, assignees);

    return assignees[0];
  }

  private validateMultipleUserConstraints(
    role: UserRole,
    assignees: User[],
  ): void {
    if (role === UserRole.corporateSecretary && assignees.length > 1) {
      throw new ConflictException(
        `Multiple users with role ${role}. Cannot create a ticket`,
      );
    }
    if (role === UserRole.director && assignees.length > 1) {
      throw new ConflictException(
        `Multiple users with role ${role}. Cannot create a ticket`,
      );
    }
  }

  private async findDirectorFallback(
    companyId: number,
    originalRole: UserRole,
  ): Promise<User> {
    const directors = await this.findUsersByFilter({
      companyId,
      role: UserRole.director,
    });

    if (!directors.length) {
      throw new ConflictException(
        `Cannot find user with role ${originalRole} or ${UserRole.director} to create a ticket`,
      );
    }

    if (directors.length > 1) {
      throw new ConflictException(
        `Multiple users with role ${UserRole.director}. Cannot create a ticket`,
      );
    }

    return directors[0];
  }

  async findUsersByFilter(filter: UserSearchFilter): Promise<User[]> {
    return this.userRepository.findAll({
      where: { companyId: filter.companyId, role: filter.role },
      order: [['createdAt', 'DESC']],
    });
  }

  private getTicketCategory(type: TicketType): TicketCategory {
    switch (type) {
      case TicketType.managementReport:
        return TicketCategory.accounting;
      case TicketType.registrationAddressChange:
        return TicketCategory.corporate;
      case TicketType.strikeOff:
        return TicketCategory.management;
      default:
        // This should never happen with proper TypeScript usage
        throw new Error(`Unknown ticket type: ${String(type)}`);
    }
  }

  private async validateTicketCreation(
    type: TicketType,
    companyId: number,
  ): Promise<void> {
    if (type === TicketType.registrationAddressChange) {
      await this.validateNoDuplicateRegistrationAddressChange(companyId);
    }
  }

  private async validateNoDuplicateRegistrationAddressChange(
    companyId: number,
  ): Promise<void> {
    const existingTicket = await this.findTicketByFilter({
      companyId,
      type: TicketType.registrationAddressChange,
      status: TicketStatus.open,
    });

    if (existingTicket) {
      throw new ConflictException(
        `Company already has an open ${TicketType.registrationAddressChange} ticket`,
      );
    }
  }

  async findTicketByFilter(filter: TicketSearchFilter): Promise<Ticket | null> {
    const whereClause: WhereOptions = {};

    if (filter.companyId !== undefined) {
      whereClause.companyId = filter.companyId;
    }
    if (filter.type !== undefined) {
      whereClause.type = filter.type;
    }
    if (filter.status !== undefined) {
      whereClause.status = filter.status;
    }
    if (filter.assigneeId !== undefined) {
      whereClause.assigneeId = filter.assigneeId;
    }

    return this.ticketRepository.findOne({
      where: whereClause,
      include: [Company, User],
    });
  }

  private async resolveAllActiveTickets(companyId: number): Promise<void> {
    await this.ticketRepository.update(
      { status: TicketStatus.resolved },
      {
        where: {
          companyId,
          status: TicketStatus.open,
        },
      },
    );
  }
}
