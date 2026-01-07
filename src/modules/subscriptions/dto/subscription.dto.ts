import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsString,
  IsBoolean,
  IsOptional,
  IsDate,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SubscriptionTier } from '../../users/entities/user.entity';
import { PaymentStatus } from '../entities/subscription.entity';

export class CreateSubscriptionDto {
  @ApiProperty({ description: 'User UUID' })
  @IsString()
  userId: string;

  @ApiProperty({ enum: SubscriptionTier, example: SubscriptionTier.PRO })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @ApiProperty({ example: 20, description: 'Subscription price in TON' })
  @IsNumber()
  amount: number;

  @ApiProperty({ example: 'TON', description: 'Payment currency' })
  @IsString()
  currency: string;

  @ApiProperty({ description: 'Subscription start date' })
  @IsDate()
  @Type(() => Date)
  startDate: Date;

  @ApiProperty({ description: 'Subscription end date' })
  @IsDate()
  @Type(() => Date)
  endDate: Date;

  @ApiPropertyOptional({ example: true, description: 'Enable auto-renewal' })
  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}

export class UpdateSubscriptionDto {
  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @ApiPropertyOptional({
    example: '0x123abc...',
    description: 'Transaction hash',
  })
  @IsOptional()
  @IsString()
  transactionHash?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}
