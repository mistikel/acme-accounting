import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Ticket } from './model/ticket.model';
import { User } from './model/user.model';
import { TicketsRepository } from './repository/tickets.repository';
import { UserRepository } from './repository/user.repository';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';

@Module({
  imports: [SequelizeModule.forFeature([Ticket, User])],
  controllers: [TicketsController],
  providers: [
    {
      provide: 'TicketsService',
      useClass: TicketsService,
    },
    {
      provide: 'TicketRepository',
      useClass: TicketsRepository,
    },
    {
      provide: 'UserRepository',
      useClass: UserRepository,
    },
  ],
})
export class TicketsModule {}
