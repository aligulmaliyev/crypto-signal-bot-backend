import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { TonVerificationService } from './ton-verification.service';
import { AutoRenewalService } from './auto-renewal.service';
import { TonRefundService } from './ton-refund.service';
import { Subscription } from '../subscriptions/entities/subscription.entity';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UsersModule } from '../users/users.module';
import { TelegramModule } from '../telegram/telegram.module';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Subscription]),
    forwardRef(() => SubscriptionsModule),
    UsersModule,
    TelegramModule,
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    TonVerificationService,
    AutoRenewalService,
    TonRefundService,
  ],
  exports: [
    PaymentsService,
    TonVerificationService,
    AutoRenewalService,
    TonRefundService,
  ],
})
export class PaymentsModule {}
