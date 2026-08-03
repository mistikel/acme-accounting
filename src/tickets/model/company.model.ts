import {
  AutoIncrement,
  Column,
  HasMany,
  Model,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';
import { User } from './user.model';

interface CompanyCreateProperties {
  name: string;
}

interface CompanyProperties extends CompanyCreateProperties {
  id: number;
}

@Table({ tableName: 'companies' })
export class Company extends Model<CompanyProperties, CompanyCreateProperties> {
  @AutoIncrement
  @PrimaryKey
  @Column
  declare id: number;

  @Column
  declare name: string;

  @HasMany(() => User)
  declare users: User[];
}
