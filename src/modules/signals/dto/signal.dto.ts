import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsEnum,
  IsArray,
  IsOptional,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { SignalType, SignalStatus } from '../entities/signal.entity';
import { SubscriptionTier } from '../../users/entities/user.entity';

export class CreateSignalDto {
  @ApiProperty({ example: 'BTC/USDT', description: 'Trading pair' })
  @IsString()
  coin: string;

  @ApiProperty({ enum: SignalType, example: SignalType.LONG })
  @IsEnum(SignalType)
  type: SignalType;

  @ApiProperty({ example: 43250.5, description: 'Entry price' })
  @IsNumber()
  entry: number;

  @ApiProperty({
    example: [43800, 44500, 45200],
    description: 'Target prices',
    type: [Number],
  })
  @IsArray()
  @IsNumber({}, { each: true })
  targets: number[];

  @ApiProperty({ example: 42800, description: 'Stop loss price' })
  @IsNumber()
  stopLoss: number;

  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 125 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(125)
  leverage?: number;

  @ApiPropertyOptional({ example: 'Strong support at 43k, bullish divergence' })
  @IsOptional()
  @IsString()
  analysis?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isPremium?: boolean;

  @ApiPropertyOptional({
    enum: SubscriptionTier,
    isArray: true,
    example: [SubscriptionTier.FREE, SubscriptionTier.BASIC],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(SubscriptionTier, { each: true })
  visibleTo?: SubscriptionTier[];
}

export class UpdateSignalDto {
  @ApiPropertyOptional({ example: 43680 })
  @IsOptional()
  @IsNumber()
  currentPrice?: number;

  @ApiPropertyOptional({ enum: SignalStatus })
  @IsOptional()
  @IsEnum(SignalStatus)
  status?: SignalStatus;

  @ApiPropertyOptional({ example: [0, 1], type: [Number] })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  hitTargets?: number[];
}
