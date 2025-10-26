import { Test, TestingModule } from '@nestjs/testing';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { TicketDto } from './dto/ticket.dto';
import { ITicketService } from './interface/ticket.interface.service';
import {
  Ticket,
  TicketCategory,
  TicketStatus,
  TicketType,
} from './model/ticket.model';
import { TicketsController } from './tickets.controller';

describe('TicketsController', () => {
  let controller: TicketsController;
  let ticketsService: jest.Mocked<ITicketService>;

  // Mock data
  const mockTicket: Ticket = {
    id: 1,
    type: TicketType.managementReport,
    status: TicketStatus.open,
    category: TicketCategory.accounting,
    companyId: 1,
    assigneeId: 1,
  } as Ticket;

  const mockTicketDto: TicketDto = {
    id: 1,
    type: TicketType.managementReport,
    companyId: 1,
    assigneeId: 1,
    status: TicketStatus.open,
    category: TicketCategory.accounting,
  };

  const mockCreateTicketDto: CreateTicketDto = {
    type: TicketType.managementReport,
    companyId: 1,
  };

  beforeEach(async () => {
    const mockTicketsService = {
      findAll: jest.fn(),
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TicketsController],
      providers: [
        {
          provide: 'TicketsService',
          useValue: mockTicketsService,
        },
      ],
    }).compile();

    controller = module.get<TicketsController>(TicketsController);
    ticketsService = module.get('TicketsService');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    it('should inject TicketsService', () => {
      expect(ticketsService).toBeDefined();
    });
  });

  describe('findAll', () => {
    it('should return array of tickets', async () => {
      const expectedTickets = [mockTicket];
      jest.spyOn(ticketsService, 'findAll').mockResolvedValue(expectedTickets);
      const result = await controller.findAll();

      expect(result).toEqual(expectedTickets);
      expect(jest.spyOn(ticketsService, 'findAll')).toHaveBeenCalledTimes(1);
    });

    it('should return empty array when no tickets exist', async () => {
      // Arrange
      jest.spyOn(ticketsService, 'findAll').mockResolvedValue([]);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(result).toEqual([]);
    });

    it('should handle service errors', async () => {
      // Arrange
      const serviceError = new Error('Database connection failed');
      jest.spyOn(ticketsService, 'findAll').mockRejectedValue(serviceError);

      // Act & Assert
      await expect(controller.findAll()).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('create', () => {
    it('should create a ticket successfully', async () => {
      // Arrange
      jest.spyOn(ticketsService, 'create').mockResolvedValue(mockTicketDto);

      // Act
      const result = await controller.create(mockCreateTicketDto);

      // Assert
      expect(result).toEqual(mockTicketDto);
      expect(jest.spyOn(ticketsService, 'create')).toHaveBeenCalledWith(
        mockCreateTicketDto,
      );
    });

    it('should create ticket with registrationAddressChange type', async () => {
      // Arrange
      const createDto: CreateTicketDto = {
        type: TicketType.registrationAddressChange,
        companyId: 2,
      };
      const expectedTicketDto: TicketDto = {
        id: 2,
        type: TicketType.registrationAddressChange,
        companyId: 2,
        assigneeId: 2,
        status: TicketStatus.open,
        category: TicketCategory.corporate,
      };
      jest.spyOn(ticketsService, 'create').mockResolvedValue(expectedTicketDto);

      // Act
      const result = await controller.create(createDto);

      // Assert
      expect(result).toEqual(expectedTicketDto);
    });

    it('should create ticket with strikeOff type', async () => {
      // Arrange
      const createDto: CreateTicketDto = {
        type: TicketType.strikeOff,
        companyId: 3,
      };
      const expectedTicketDto: TicketDto = {
        id: 3,
        type: TicketType.strikeOff,
        companyId: 3,
        assigneeId: 3,
        status: TicketStatus.open,
        category: TicketCategory.management,
      };
      jest.spyOn(ticketsService, 'create').mockResolvedValue(expectedTicketDto);

      // Act
      const result = await controller.create(createDto);

      // Assert
      expect(result).toEqual(expectedTicketDto);
    });

    it('should handle service errors during creation', async () => {
      // Arrange
      const serviceError = new Error('Failed to create ticket');
      jest.spyOn(ticketsService, 'create').mockRejectedValue(serviceError);

      // Act & Assert
      await expect(controller.create(mockCreateTicketDto)).rejects.toThrow(
        'Failed to create ticket',
      );
    });
  });
});
