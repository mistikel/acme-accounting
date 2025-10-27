import {
  AutoIncrement,
  Column,
  CreatedAt,
  DataType,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';

export enum JobStatus {
  incoming = 'incoming',
  processing = 'processing',
  completed = 'completed',
  failed = 'failed',
}

export enum JobType {
  reportGeneration = 'report_generation',
}

@Table({ tableName: 'jobs' })
export class Job extends Model<Job> {
  @PrimaryKey
  @AutoIncrement
  @Column
  declare id: number;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  declare jobId: string;

  @Column({
    type: DataType.ENUM(...Object.values(JobType)),
    allowNull: false,
  })
  declare type: JobType;

  @Column({
    type: DataType.ENUM(...Object.values(JobStatus)),
    allowNull: false,
    defaultValue: JobStatus.incoming,
  })
  declare status: JobStatus;

  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  declare payload?: Record<string, any>;

  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  declare result?: Record<string, any>;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare error?: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  declare attempts: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 3,
  })
  declare maxAttempts: number;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare startedAt?: Date;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare completedAt?: Date;

  @CreatedAt
  declare createdAt: Date;

  @UpdatedAt
  declare updatedAt: Date;
}
