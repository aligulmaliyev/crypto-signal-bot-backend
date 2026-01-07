import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum SignalType {
  LONG = 'LONG',
  SHORT = 'SHORT',
}

export enum SignalStatus {
  ACTIVE = 'ACTIVE',
  HIT_TP1 = 'HIT_TP1',
  HIT_TP2 = 'HIT_TP2',
  HIT_TP3 = 'HIT_TP3',
  STOPPED = 'STOPPED',
  CLOSED = 'CLOSED',
}

@Entity('signals')
export class Signal {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'BTC/USDT' })
  @Column()
  coin: string;

  @ApiProperty({ enum: SignalType })
  @Column({
    type: 'enum',
    enum: SignalType, // BU VACİB!
  })
  type: SignalType;

  @ApiProperty({ example: 43250.5 })
  @Column('decimal', { precision: 18, scale: 8 })
  entry: number;

  @ApiProperty({ example: [43800, 44500, 45200], type: [Number] })
  @Column('decimal', { precision: 18, scale: 8, array: true })
  targets: number[];

  @ApiProperty({ example: 42800 })
  @Column('decimal', { precision: 18, scale: 8 })
  stopLoss: number;

  @ApiPropertyOptional({ example: 5 })
  @Column({ nullable: true })
  leverage: number;

  @ApiPropertyOptional({ example: 43680 })
  @Column('decimal', { precision: 18, scale: 8, nullable: true })
  currentPrice: number | null;

  @ApiProperty({ enum: SignalStatus })
  @Column({
    type: 'enum',
    enum: SignalStatus, // BU VACİB!
    default: SignalStatus.ACTIVE,
  })
  status: SignalStatus;

  @ApiProperty({ example: [0, 1], type: [Number] })
  @Column('int', { array: true, default: '{}' })
  hitTargets: number[];

  @ApiPropertyOptional()
  @Column('text', { nullable: true })
  analysis: string | null;

  @ApiProperty({ example: false })
  @Column({ default: false })
  isPremium: boolean;

  @ApiProperty({ example: ['FREE', 'BASIC', 'PRO'], type: [String] })
  @Column('text', { array: true, default: '{FREE,BASIC,PRO,VIP}' })
  visibleTo: string[];

  @ApiProperty()
  @CreateDateColumn()
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updatedAt: Date;
}
