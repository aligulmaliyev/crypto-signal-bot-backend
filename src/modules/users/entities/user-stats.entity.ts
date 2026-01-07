import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum TradeResult {
  WIN = 'WIN',
  LOSS = 'LOSS',
  BREAKEVEN = 'BREAKEVEN',
}

@Entity('user_signal_results')
export class UserSignalResult {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  userId: string;

  @Column()
  signalId: string;

  @Column({
    type: 'enum',
    enum: TradeResult,
  })
  result: TradeResult;

  @Column('decimal', { precision: 10, scale: 2 })
  profitLossPercentage: number;

  @Column('decimal', { precision: 18, scale: 8, nullable: true })
  entryPrice: number;

  @Column('decimal', { precision: 18, scale: 8, nullable: true })
  exitPrice: number;

  @CreateDateColumn()
  createdAt: Date;
}
