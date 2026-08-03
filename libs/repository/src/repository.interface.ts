import { CreateOptions, FindOptions, UpdateOptions } from 'sequelize';
import { Model } from 'sequelize-typescript';

export interface IBaseRepository<T extends Model> {
  findAll(options?: FindOptions<T['_attributes']>): Promise<T[]>;

  findOne(options: FindOptions<T['_attributes']>): Promise<T | null>;

  create(data: Partial<T['_attributes']>, options?: CreateOptions): Promise<T>;

  update(
    data: Partial<T['_attributes']>,
    options: UpdateOptions<T['_attributes']>,
  ): Promise<[number]>;
}
