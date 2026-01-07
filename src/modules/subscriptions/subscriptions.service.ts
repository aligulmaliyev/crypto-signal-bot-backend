import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, LessThan, Between } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  Subscription,
  PaymentStatus,
  SubscriptionTier as PlanTier,
} from './entities/subscription.entity';
import { UsersService } from '../users/users.service';
import { SubscriptionTier } from '../users/entities/user.entity';
import { AutoRenewalService } from '../payments/auto-renewal.service';
import { TonRefundService } from '../payments/ton-refund.service';

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
    private usersService: UsersService,
    @Inject(forwardRef(() => AutoRenewalService))
    private autoRenewalService: AutoRenewalService,
    private tonRefundService: TonRefundService,
  ) {}

  async create(subscriptionData: Partial<Subscription>): Promise<Subscription> {
    const subscription = this.subscriptionRepository.create(subscriptionData);
    return this.subscriptionRepository.save(subscription);
  }

  async findById(id: string): Promise<Subscription> {
    const subscription = await this.subscriptionRepository.findOne({
      where: { id },
      relations: ['user'],
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    return subscription;
  }

  async findByUserId(userId: string): Promise<Subscription[]> {
    return this.subscriptionRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async findActiveSubscription(userId: string): Promise<Subscription | null> {
    return this.subscriptionRepository.findOne({
      where: {
        userId,
        status: PaymentStatus.COMPLETED,
        endDate: MoreThan(new Date()),
      },
      order: { endDate: 'DESC' },
    });
  }

  async updateStatus(id: string, status: PaymentStatus): Promise<Subscription> {
    const subscription = await this.findById(id);
    subscription.status = status;
    return this.subscriptionRepository.save(subscription);
  }

  async cancelAutoRenew(id: string, userId: string): Promise<Subscription> {
    const subscription = await this.subscriptionRepository.findOne({
      where: { id, userId },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    subscription.autoRenew = false;
    return this.subscriptionRepository.save(subscription);
  }

  async enableAutoRenew(id: string, userId: string): Promise<Subscription> {
    const subscription = await this.subscriptionRepository.findOne({
      where: { id, userId },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    subscription.autoRenew = true;
    return this.subscriptionRepository.save(subscription);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async checkExpiredSubscriptions() {
    const expiredSubscriptions = await this.subscriptionRepository.find({
      where: {
        status: PaymentStatus.COMPLETED,
        endDate: LessThan(new Date()),
      },
    });

    for (const subscription of expiredSubscriptions) {
      const activeSubscription = await this.findActiveSubscription(
        subscription.userId,
      );

      if (!activeSubscription) {
        await this.usersService.updateSubscription(
          subscription.userId,
          SubscriptionTier.FREE,
          null,
        );

        this.logger.log(`User ${subscription.userId} downgraded to FREE tier`);
      }
    }

    this.logger.log(
      `Checked ${expiredSubscriptions.length} expired subscriptions`,
    );
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleAutoRenewals() {
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiringSubscriptions = await this.subscriptionRepository.find({
      where: {
        status: PaymentStatus.COMPLETED,
        autoRenew: true,
        endDate: Between(today, threeDaysFromNow),
      },
    });

    let successCount = 0;
    let failCount = 0;

    for (const subscription of expiringSubscriptions) {
      const success =
        await this.autoRenewalService.processAutoRenewal(subscription);

      if (success) {
        successCount++;
      } else {
        failCount++;
      }
    }

    this.logger.log(
      `Auto-renewal processed: ${successCount} successful, ${failCount} failed`,
    );
  }

  async getSubscriptionStats() {
    const [subscriptions, total] =
      await this.subscriptionRepository.findAndCount();

    const completed = subscriptions.filter(
      (s) => s.status === PaymentStatus.COMPLETED,
    ).length;
    const pending = subscriptions.filter(
      (s) => s.status === PaymentStatus.PENDING,
    ).length;
    const failed = subscriptions.filter(
      (s) => s.status === PaymentStatus.FAILED,
    ).length;
    const refunded = subscriptions.filter(
      (s) => s.status === PaymentStatus.REFUNDED,
    ).length;

    const active = await this.subscriptionRepository.count({
      where: {
        status: PaymentStatus.COMPLETED,
        endDate: MoreThan(new Date()),
      },
    });

    const basicRevenue = subscriptions
      .filter(
        (s) =>
          s.status === PaymentStatus.COMPLETED && s.tier === PlanTier.BASIC,
      )
      .reduce((sum, s) => sum + Number(s.amount), 0);

    const proRevenue = subscriptions
      .filter(
        (s) => s.status === PaymentStatus.COMPLETED && s.tier === PlanTier.PRO,
      )
      .reduce((sum, s) => sum + Number(s.amount), 0);

    const vipRevenue = subscriptions
      .filter(
        (s) => s.status === PaymentStatus.COMPLETED && s.tier === PlanTier.VIP,
      )
      .reduce((sum, s) => sum + Number(s.amount), 0);

    const totalRevenue = basicRevenue + proRevenue + vipRevenue;

    return {
      total,
      completed,
      pending,
      failed,
      refunded,
      active,
      revenue: {
        total: totalRevenue,
        basic: basicRevenue,
        pro: proRevenue,
        vip: vipRevenue,
      },
    };
  }

  async refundSubscription(id: string, reason?: string): Promise<Subscription> {
    const subscription = await this.findById(id);

    if (subscription.status !== PaymentStatus.COMPLETED) {
      throw new BadRequestException(
        'Only completed subscriptions can be refunded',
      );
    }

    const daysSinceCreation = Math.floor(
      (Date.now() - subscription.createdAt.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysSinceCreation > 7) {
      throw new BadRequestException('Refund period has expired (7 days)');
    }

    if (!subscription.transactionHash) {
      throw new BadRequestException('No transaction hash found');
    }

    const senderAddress = 'UQ...'; // Would get from transaction verification

    const refundResult = await this.tonRefundService.processRefund(
      senderAddress,
      subscription.amount,
      reason || 'Subscription refund',
    );

    if (!refundResult.success) {
      throw new BadRequestException(`Refund failed: ${refundResult.error}`);
    }

    subscription.status = PaymentStatus.REFUNDED;
    await this.subscriptionRepository.save(subscription);

    await this.usersService.updateSubscription(
      subscription.userId,
      SubscriptionTier.FREE,
      null,
    );

    this.logger.log(
      `Refund processed for subscription ${id}. TX: ${refundResult.txHash}`,
    );

    return subscription;
  }
}
