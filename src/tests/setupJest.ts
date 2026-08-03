import { Test } from '@nestjs/testing';
import { DestroyOptions } from 'sequelize';
import { Model, ModelCtor } from 'sequelize-typescript';
import { DbModule } from '../db.module';
import { Company } from '../tickets/model/company.model';
import { Ticket } from '../tickets/model/ticket.model';
import { User } from '../tickets/model/user.model';

beforeEach(() => {
  jest.restoreAllMocks();
  // await cleanTables();
});

export async function cleanTables() {
  await Test.createTestingModule({
    imports: [DbModule],
  }).compile();

  const models: ModelCtor<Model>[] = [Ticket, User, Company];
  for (const model of models) {
    await cleanTable(model);
  }

  async function cleanTable<T extends Model>(model: ModelCtor<T>) {
    const options: DestroyOptions = {
      where: {},
    };
    try {
      await model.unscoped().destroy(options);
    } catch (err) {
      // https://github.com/sequelize/sequelize/issues/14807
      console.error(err as Error);
      throw err;
    }
  }
}
