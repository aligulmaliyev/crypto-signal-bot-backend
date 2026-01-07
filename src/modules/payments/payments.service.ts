import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import {
  Subscription,
  PaymentStatus,
} from '../subscriptions/entities/subscription.entity';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsersService } from '../users/users.service';
import { SubscriptionTier } from '../users/entities/user.entity';
import { TonVerificationService } from './ton-verification.service';
import { TelegramService } from '../telegram/telegram.service';

@Injectable()
export class PaymentsService {
  private readonly PRICES: Record<string, number> = {
    BASIC: 10,
    PRO: 20,
    VIP: 50,
  };

  private readonly MERCHANT_WALLET: string;

  constructor(
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
    private subscriptionsService: SubscriptionsService,
    private usersService: UsersService,
    private configService: ConfigService,
    private tonVerificationService: TonVerificationService,
    private telegramService: TelegramService,
  ) {
    const wallet = this.configService.get<string>('MERCHANT_WALLET');

    if (!wallet) {
      throw new Error(
        'MERCHANT_WALLET must be defined in environment variables',
      );
    }

    this.MERCHANT_WALLET = wallet;
  }

  async createPayment(userId: string, tier: SubscriptionTier) {
    if (tier === SubscriptionTier.FREE) {
      throw new BadRequestException('Cannot create payment for free tier');
    }

    const user = await this.usersService.findById(userId);
    const amount = this.PRICES[tier];

    if (!amount) {
      throw new BadRequestException('Invalid subscription tier');
    }

    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);

    const subscription = await this.subscriptionsService.create({
      userId: user.id,
      tier,
      amount,
      currency: 'TON',
      status: PaymentStatus.PENDING,
      startDate,
      endDate,
    });

    const paymentLink = this.generateTONPaymentLink(subscription.id, amount);

    return {
      subscriptionId: subscription.id,
      amount,
      currency: 'TON',
      paymentLink,
      merchantWallet: this.MERCHANT_WALLET,
    };
  }

  private generateTONPaymentLink(
    subscriptionId: string,
    amount: number,
  ): string {
    const tonAmount = amount;
    const comment = `subscription_${subscriptionId}`;

    return `ton://transfer/${this.MERCHANT_WALLET}?amount=${tonAmount * 1e9}&text=${comment}`;
  }

  async verifyPayment(subscriptionId: string, transactionHash: string) {
    const subscription =
      await this.subscriptionsService.findById(subscriptionId);

    if (subscription.status === PaymentStatus.COMPLETED) {
      throw new BadRequestException('Payment already verified');
    }

    const verification = await this.tonVerificationService.verifyTransaction(
      transactionHash,
      subscription.amount,
      `subscription_${subscriptionId}`,
    );

    if (verification.isValid) {
      await this.subscriptionsService.updateStatus(
        subscriptionId,
        PaymentStatus.COMPLETED,
      );
      subscription.transactionHash = transactionHash;
      await this.subscriptionRepository.save(subscription);

      await this.usersService.updateSubscription(
        subscription.userId,
        subscription.tier,
        subscription.endDate,
      );

      // Get user
      const user = await this.usersService.findById(subscription.userId);

      // Send notification to user
      await this.telegramService.sendPaymentNotification(
        user.telegramId,
        subscription,
      );

      // Send invoice to admin
      const adminIds = this.configService.get<string>('ADMIN_TELEGRAM_IDS');
      if (adminIds) {
        await this.telegramService.sendAdminInvoice(
          adminIds,
          subscription,
          user,
        );
      }

      return {
        success: true,
        message: 'Payment verified successfully',
        amount: verification.actualAmount,
      };
    }

    throw new BadRequestException('Payment verification failed');
  }

  async checkPaymentStatus(subscriptionId: string) {
    const subscription =
      await this.subscriptionsService.findById(subscriptionId);

    if (subscription.status === PaymentStatus.COMPLETED) {
      return {
        status: 'completed',
        subscription,
      };
    }

    if (!subscription.transactionHash) {
      return {
        status: 'pending',
        message: 'Waiting for transaction',
      };
    }

    const txStatus = await this.tonVerificationService.getTransactionStatus(
      subscription.transactionHash,
    );

    return {
      status: txStatus,
      subscription,
    };
  }

  async getSubscriptionHistory(userId: string) {
    return this.subscriptionsService.findByUserId(userId);
  }

  async cancelSubscription(subscriptionId: string, userId: string) {
    return this.subscriptionsService.cancelAutoRenew(subscriptionId, userId);
  }

  async getMerchantBalance() {
    return this.tonVerificationService.getBalance();
  }
}
