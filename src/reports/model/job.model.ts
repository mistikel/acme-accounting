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
  jobId!: string;

  @Column({
    type: DataType.ENUM(...Object.values(JobType)),
    allowNull: false,
  })
  type!: JobType;

  @Column({
    type: DataType.ENUM(...Object.values(JobStatus)),
    allowNull: false,
    defaultValue: JobStatus.incoming,
  })
  status!: JobStatus;

  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  payload?: Record<string, any>;

  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  result?: Record<string, any>;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  error?: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  attempts!: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 3,
  })
  maxAttempts!: number;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  startedAt?: Date;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  completedAt?: Date;

  @CreatedAt
  declare createdAt: Date;

  @UpdatedAt
  declare updatedAt: Date;
}
