import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Subscription,
  PaymentStatus,
} from '../subscriptions/entities/subscription.entity';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsersService } from '../users/users.service';
import { TonVerificationService } from './ton-verification.service';
import { User } from '../users/entities/user.entity';

@Injectable()
export class AutoRenewalService {
  private readonly logger = new Logger(AutoRenewalService.name);

  private readonly PRICES: Record<string, number> = {
    BASIC: 10,
    PRO: 20,
    VIP: 50,
  };

  constructor(
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
    @Inject(forwardRef(() => SubscriptionsService))
    private subscriptionsService: SubscriptionsService,
    private usersService: UsersService,
    private tonVerificationService: TonVerificationService,
    private configService: ConfigService,
  ) {}

  async processAutoRenewal(subscription: Subscription): Promise<boolean> {
    try {
      this.logger.log(
        `Processing auto-renewal for subscription ${subscription.id}`,
      );

      const user = await this.usersService.findById(subscription.userId);
      const amount = this.PRICES[subscription.tier];

      // Create new subscription
      const startDate = new Date(subscription.endDate);
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + 1);

      const newSubscription = this.subscriptionRepository.create({
        userId: user.id,
        tier: subscription.tier,
        amount,
        currency: 'TON',
        status: PaymentStatus.PENDING,
        startDate,
        endDate,
        autoRenew: true,
      });

      await this.subscriptionRepository.save(newSubscription);

      // Send notification to user
      await this.sendRenewalNotification(user, newSubscription);

      this.logger.log(
        `Auto-renewal subscription created: ${newSubscription.id}`,
      );

      return true;
    } catch (error) {
      this.logger.error(
        `Auto-renewal failed for subscription ${subscription.id}:`,
        error,
      );

      // Send failure notification
      await this.sendRenewalFailureNotification(subscription);

      return false;
    }
  }

  private async sendRenewalNotification(
    user: User,
    subscription: Subscription,
  ) {
    const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN');

    if (!botToken) {
      this.logger.warn(
        'TELEGRAM_BOT_TOKEN not configured, skipping notification',
      );
      return;
    }

    const message = `
🔄 Subscription Auto-Renewal

Your ${subscription.tier} subscription is expiring soon!

New subscription has been created:
- Amount: ${subscription.amount} TON
- Valid until: ${subscription.endDate.toLocaleDateString()}

Please complete the payment within 24 hours to continue enjoying premium features.

Payment ID: ${subscription.id}
    `;

    try {
      const response = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: user.telegramId,
            text: message,
            parse_mode: 'HTML',
          }),
        },
      );

      if (!response.ok) {
        throw new Error('Failed to send notification');
      }

      this.logger.log(`Renewal notification sent to user ${user.telegramId}`);
    } catch (error) {
      this.logger.error('Error sending renewal notification:', error);
    }
  }

  private async sendRenewalFailureNotification(subscription: Subscription) {
    const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN');

    if (!botToken) return;

    const user = await this.usersService.findById(subscription.userId);

    const message = `
⚠️ Subscription Expiration Notice

Your ${subscription.tier} subscription is expiring soon and auto-renewal failed.

Please renew manually to continue enjoying premium features.

Go to: Settings → Subscription
    `;

    try {
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: user.telegramId,
          text: message,
        }),
      });
    } catch (error) {
      this.logger.error('Error sending failure notification:', error);
    }
  }
}
