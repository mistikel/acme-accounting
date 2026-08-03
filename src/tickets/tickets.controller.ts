import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { TicketDto } from './dto/ticket.dto';
import { ITicketService } from './interface/ticket.interface.service';

@Controller('api/v1/tickets')
export class TicketsController {
  constructor(
    @Inject('TicketsService')
    private readonly ticketsService: ITicketService,
  ) {}

  @Get()
  async findAll() {
    return await this.ticketsService.findAll();
  }

  @Post()
  async create(@Body() createTicketDto: CreateTicketDto): Promise<TicketDto> {
    return await this.ticketsService.create(createTicketDto);
  }
}
