import { ApiProperty } from '@nestjs/swagger';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Subscription } from '../../subscriptions/entities/subscription.entity';

export enum SubscriptionTier {
  FREE = 'FREE',
  BASIC = 'BASIC',
  PRO = 'PRO',
  VIP = 'VIP',
}

@Entity('users')
export class User {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty()
  @Column({ unique: true })
  telegramId: number;

  @ApiProperty()
  @Column()
  firstName: string;

  @ApiProperty({ required: false })
  @Column({ nullable: true })
  lastName?: string;

  @ApiProperty({ required: false })
  @Column({ nullable: true })
  username?: string;

  @ApiProperty({ required: false })
  @Column({ nullable: true })
  languageCode?: string;

  @ApiProperty({ enum: SubscriptionTier })
  @Column({
    type: 'enum',
    enum: SubscriptionTier, // BU VACİB!
    default: SubscriptionTier.FREE,
  })
  subscriptionTier: SubscriptionTier;

  @ApiProperty({ required: false })
  @Column({ nullable: true, type: 'timestamp' })
  subscriptionExpiry?: Date | null;

  @ApiProperty()
  @Column({ default: true })
  isActive: boolean;

  @OneToMany(() => Subscription, (subscription) => subscription.user)
  subscriptions: Subscription[];

  @ApiProperty()
  @CreateDateColumn()
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updatedAt: Date;
}
