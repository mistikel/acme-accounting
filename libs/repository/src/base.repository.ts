import { Injectable } from '@nestjs/common';
import { CreateOptions, FindOptions, UpdateOptions } from 'sequelize';
import { Model, ModelCtor } from 'sequelize-typescript';
import { IBaseRepository } from './repository.interface';

@Injectable()
export abstract class BaseRepository<T extends Model>
  implements IBaseRepository<T>
{
  protected readonly model: ModelCtor<T>;

  constructor(model: ModelCtor<T>) {
    this.model = model;
  }

  async findAll(options?: FindOptions<T['_attributes']>): Promise<T[]> {
    return this.model.findAll(options);
  }

  async findOne(options: FindOptions<T['_attributes']>): Promise<T | null> {
    return this.model.findOne(options);
  }

  async create(
    data: Partial<T['_attributes']>,
    options?: CreateOptions,
  ): Promise<T> {
    return this.model.create(data as any, options);
  }

  async update(
    data: Partial<T['_attributes']>,
    options: UpdateOptions<T['_attributes']>,
  ): Promise<[number]> {
    return this.model.update(data, options);
  }

  getModel(): ModelCtor<T> {
    return this.model;
  }
}
