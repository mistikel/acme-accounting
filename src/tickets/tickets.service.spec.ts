import { BaseRepository } from '@app/repository/base.repository';
import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { TicketDto } from './dto/ticket.dto';
import { Company } from './model/company.model';
import {
  Ticket,
  TicketCategory,
  TicketStatus,
  TicketType,
} from './model/ticket.model';
import { User, UserRole } from './model/user.model';
import { TicketsService } from './tickets.service';

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketRepo: jest.Mocked<BaseRepository<Ticket>>;
  let userRepo: jest.Mocked<BaseRepository<User>>;

  // Mock data
  const mockCompany = {
    id: 1,
    name: 'Test Company',
  } as Company;

  const mockUser = {
    id: 1,
    name: 'John Doe',
    role: UserRole.accountant,
    companyId: 1,
    company: mockCompany,
  } as User;

  const mockDirector = {
    id: 2,
    name: 'Jane Director',
    role: UserRole.director,
    companyId: 1,
    company: mockCompany,
  } as User;

  const mockCorporateSecretary = {
    id: 3,
    name: 'Bob Secretary',
    role: UserRole.corporateSecretary,
    companyId: 1,
    company: mockCompany,
  } as User;

  const mockTicket = {
    id: 1,
    type: TicketType.managementReport,
    status: TicketStatus.open,
    category: TicketCategory.accounting,
    companyId: 1,
    assigneeId: 1,
    company: mockCompany,
    assignee: mockUser,
  } as Ticket;

  beforeEach(async () => {
    const mockTicketRepo = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };

    const mockUserRepo = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TicketsService,
        {
          provide: 'TicketRepository',
          useValue: mockTicketRepo,
        },
        {
          provide: 'UserRepository',
          useValue: mockUserRepo,
        },
      ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
    ticketRepo = module.get('TicketRepository');
    userRepo = module.get('UserRepository');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all tickets includes', async () => {
      const expectedTickets = [mockTicket];
      jest.spyOn(ticketRepo, 'findAll').mockResolvedValue(expectedTickets);

      const result = await service.findAll();

      expect(result).toEqual(expectedTickets);
      expect(jest.spyOn(ticketRepo, 'findAll')).toHaveBeenCalledWith({
        include: [Company, User],
      });
    });

    it('should return empty array when no tickets exist', async () => {
      jest.spyOn(ticketRepo, 'findAll').mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe('findTicketByFilter', () => {
    it('should find single ticket by filter', async () => {
      const filter = { companyId: 1, type: TicketType.managementReport };
      jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(mockTicket);

      const result = await service.findTicketByFilter(filter);

      expect(result).toEqual(mockTicket);
      expect(jest.spyOn(ticketRepo, 'findOne')).toHaveBeenCalledWith({
        where: { companyId: 1, type: TicketType.managementReport },
        include: [Company, User],
      });
    });

    it('should return null when no ticket found', async () => {
      const filter = { companyId: 999 };
      jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(null);

      const result = await service.findTicketByFilter(filter);

      expect(result).toBeNull();
    });
  });

  describe('findUsersByFilter', () => {
    it('should find users by company and role', async () => {
      const filter = { companyId: 1, role: UserRole.accountant };
      const expectedUsers = [mockUser];
      jest.spyOn(userRepo, 'findAll').mockResolvedValue(expectedUsers);

      const result = await service.findUsersByFilter(filter);

      expect(result).toEqual(expectedUsers);
      expect(jest.spyOn(userRepo, 'findAll')).toHaveBeenCalledWith({
        where: { companyId: 1, role: UserRole.accountant },
        order: [['createdAt', 'DESC']],
      });
    });
  });

  describe('create', () => {
    describe('managementReport tickets', () => {
      it('should create management report ticket successfully', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.managementReport,
          companyId: 1,
        };
        const createdTicket = { ...mockTicket, id: 123 };
        const expectedDto: TicketDto = {
          id: 123,
          type: TicketType.managementReport,
          companyId: 1,
          assigneeId: 1,
          status: TicketStatus.open,
          category: TicketCategory.accounting,
        };

        jest.spyOn(userRepo, 'findAll').mockResolvedValue([mockUser]);
        jest
          .spyOn(ticketRepo, 'create')
          .mockResolvedValue(createdTicket as unknown as Ticket);

        const result = await service.create(dto);

        expect(result).toEqual(expectedDto);
        expect(jest.spyOn(ticketRepo, 'create')).toHaveBeenCalledWith({
          companyId: 1,
          assigneeId: 1,
          category: TicketCategory.accounting,
          type: TicketType.managementReport,
          status: TicketStatus.open,
        });
      });

      it('should take most recent accountant when multiple exist', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.managementReport,
          companyId: 1,
        };
        const accountant1 = { ...mockUser, id: 1 } as User;
        const accountant2 = { ...mockUser, id: 2 } as User;
        const createdTicket = { ...mockTicket, id: 123, assigneeId: 1 };

        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValue([accountant1, accountant2]);
        jest
          .spyOn(ticketRepo, 'create')
          .mockResolvedValue(createdTicket as unknown as Ticket);

        const result = await service.create(dto);

        expect(result.assigneeId).toBe(1);
      });

      it('should throw ConflictException when no accountant found', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.managementReport,
          companyId: 1,
        };

        jest.spyOn(userRepo, 'findAll').mockResolvedValue([]);

        await expect(service.create(dto)).rejects.toThrow(ConflictException);
        await expect(service.create(dto)).rejects.toThrow(
          'Cannot find user with role accountant to create a ticket',
        );
      });
    });

    describe('registrationAddressChange tickets', () => {
      it('should create registration address change ticket with corporate secretary', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.registrationAddressChange,
          companyId: 1,
        };
        const createdTicket = {
          ...mockTicket,
          id: 123,
          type: TicketType.registrationAddressChange,
          category: TicketCategory.corporate,
          assigneeId: 3,
        };

        jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(null);
        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValue([mockCorporateSecretary]);
        jest
          .spyOn(ticketRepo, 'create')
          .mockResolvedValue(createdTicket as unknown as Ticket);

        const result = await service.create(dto);

        expect(result.type).toBe(TicketType.registrationAddressChange);
        expect(result.category).toBe(TicketCategory.corporate);
        expect(result.assigneeId).toBe(3);
      });

      it('should fallback to director when no corporate secretary found', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.registrationAddressChange,
          companyId: 1,
        };
        const createdTicket = {
          ...mockTicket,
          id: 123,
          type: TicketType.registrationAddressChange,
          category: TicketCategory.corporate,
          assigneeId: 2,
        };

        jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(null);
        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([mockDirector]);
        jest
          .spyOn(ticketRepo, 'create')
          .mockResolvedValue(createdTicket as unknown as Ticket);

        const result = await service.create(dto);

        expect(result.assigneeId).toBe(2);
      });

      it('should throw ConflictException when multiple corporate secretaries exist', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.registrationAddressChange,
          companyId: 1,
        };
        const corporateSecretary1 = {
          ...mockCorporateSecretary,
          id: 3,
        } as User;
        const corporateSecretary2 = {
          ...mockCorporateSecretary,
          id: 4,
        } as User;

        jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(null);
        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValue([corporateSecretary1, corporateSecretary2]);

        await expect(service.create(dto)).rejects.toThrow(ConflictException);
        await expect(service.create(dto)).rejects.toThrow(
          'Multiple users with role corporateSecretary. Cannot create a ticket',
        );
      });

      it('should throw ConflictException when multiple directors exist (fallback scenario)', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.registrationAddressChange,
          companyId: 1,
        };
        const director1 = { ...mockDirector, id: 2 } as User;
        const director2 = { ...mockDirector, id: 5 } as User;

        jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(null);
        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([director1, director2]);

        await expect(service.create(dto)).rejects.toThrow(
          'Multiple users with role director. Cannot create a ticket',
        );
      });

      it('should throw ConflictException when duplicate open ticket exists', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.registrationAddressChange,
          companyId: 1,
        };
        const existingTicket = {
          ...mockTicket,
          type: TicketType.registrationAddressChange,
          status: TicketStatus.open,
        } as Ticket;

        jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(existingTicket);

        await expect(service.create(dto)).rejects.toThrow(ConflictException);
        await expect(service.create(dto)).rejects.toThrow(
          'Company already has an open registrationAddressChange ticket',
        );
      });

      it('should allow creation when existing ticket is resolved', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.registrationAddressChange,
          companyId: 1,
        };
        const createdTicket = {
          ...mockTicket,
          id: 124,
          type: TicketType.registrationAddressChange,
          category: TicketCategory.corporate,
          assigneeId: 3,
        };

        jest.spyOn(ticketRepo, 'findOne').mockResolvedValue(null);
        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValue([mockCorporateSecretary]);
        jest
          .spyOn(ticketRepo, 'create')
          .mockResolvedValue(createdTicket as unknown as Ticket);

        const result = await service.create(dto);

        expect(result).toBeDefined();
        expect(result.type).toBe(TicketType.registrationAddressChange);
      });
    });

    describe('strikeOff tickets', () => {
      it('should create strikeOff ticket and resolve all active tickets', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.strikeOff,
          companyId: 1,
        };
        const createdTicket = {
          ...mockTicket,
          id: 125,
          type: TicketType.strikeOff,
          category: TicketCategory.management,
          assigneeId: 2,
        };

        jest.spyOn(userRepo, 'findAll').mockResolvedValue([mockDirector]);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        jest.spyOn(ticketRepo, 'update').mockResolvedValue([1] as any);
        jest
          .spyOn(ticketRepo, 'create')
          .mockResolvedValue(createdTicket as unknown as Ticket);

        const result = await service.create(dto);

        expect(result.type).toBe(TicketType.strikeOff);
        expect(result.category).toBe(TicketCategory.management);
        expect(result.assigneeId).toBe(2);

        expect(jest.spyOn(ticketRepo, 'update')).toHaveBeenCalledWith(
          { status: TicketStatus.resolved },
          {
            where: {
              companyId: 1,
              status: TicketStatus.open,
            },
          },
        );
      });

      it('should throw ConflictException when no director found', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.strikeOff,
          companyId: 1,
        };

        jest.spyOn(userRepo, 'findAll').mockResolvedValue([]);

        await expect(service.create(dto)).rejects.toThrow(ConflictException);
        await expect(service.create(dto)).rejects.toThrow(
          'Cannot find user with role director to create a ticket',
        );
      });

      it('should throw ConflictException when multiple directors exist', async () => {
        const dto: CreateTicketDto = {
          type: TicketType.strikeOff,
          companyId: 1,
        };
        const director1 = { ...mockDirector, id: 2 } as User;
        const director2 = { ...mockDirector, id: 6 } as User;

        jest
          .spyOn(userRepo, 'findAll')
          .mockResolvedValue([director1, director2]);

        await expect(service.create(dto)).rejects.toThrow(ConflictException);
        await expect(service.create(dto)).rejects.toThrow(
          'Multiple users with role director. Cannot create a ticket',
        );
      });
    });
  });
});
