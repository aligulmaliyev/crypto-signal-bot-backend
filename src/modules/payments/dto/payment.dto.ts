import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';
import { SubscriptionTier } from '../../users/entities/user.entity';

export class CreatePaymentDto {
  @ApiProperty({
    enum: SubscriptionTier,
    example: SubscriptionTier.PRO,
    description: 'Subscription tier to purchase',
  })
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;
}

export class VerifyPaymentDto {
  @ApiProperty({
    example: 'uuid-subscription-id',
    description: 'Subscription ID from payment creation',
  })
  @IsString()
  subscriptionId: string;

  @ApiProperty({
    example: '0x123abc...',
    description: 'TON blockchain transaction hash',
  })
  @IsString()
  transactionHash: string;
}

export class PaymentResponseDto {
  @ApiProperty()
  subscriptionId: string;

  @ApiProperty({ example: 20 })
  amount: number;

  @ApiProperty({ example: 'TON' })
  currency: string;

  @ApiProperty({ example: 'ton://transfer/...' })
  paymentLink: string;

  @ApiProperty()
  merchantWallet: string;
}
