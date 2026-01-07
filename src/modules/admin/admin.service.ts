import { Injectable } from '@nestjs/common';
import { SignalsService } from '../signals/signals.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, SubscriptionTier } from '../users/entities/user.entity';
import { Signal, SignalStatus } from '../signals/entities/signal.entity';
import {
  Subscription,
  PaymentStatus,
} from '../subscriptions/entities/subscription.entity';

@Injectable()
export class AdminService {
  constructor(
    private signalsService: SignalsService,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Signal)
    private signalRepository: Repository<Signal>,
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
  ) {}

  async getDashboardStats() {
    const [users, totalUsers] = await this.userRepository.findAndCount();
    const [signals, totalSignals] = await this.signalRepository.findAndCount();
    const [subscriptions, totalSubscriptions] =
      await this.subscriptionRepository.findAndCount();

    const activeUsers = users.filter((u) => u.isActive).length;
    const premiumUsers = users.filter(
      (u) => u.subscriptionTier !== SubscriptionTier.FREE,
    ).length;

    const activeSubscriptions = subscriptions.filter(
      (s) =>
        s.status === PaymentStatus.COMPLETED &&
        new Date(s.endDate) > new Date(),
    ).length;

    const totalRevenue = subscriptions
      .filter((s) => s.status === PaymentStatus.COMPLETED)
      .reduce((sum, s) => sum + Number(s.amount), 0);

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        premium: premiumUsers,
      },
      signals: {
        total: totalSignals,
        active: signals.filter((s) => s.status === SignalStatus.ACTIVE).length,
      },
      subscriptions: {
        total: totalSubscriptions,
        active: activeSubscriptions,
      },
      revenue: {
        total: totalRevenue,
        monthly: totalRevenue, // TODO: Calculate monthly revenue
      },
    };
  }

  async getAllUsers(page = 1, limit = 20) {
    const [users, total] = await this.userRepository.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      data: users,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAllSignals(page = 1, limit = 20) {
    const [signals, total] = await this.signalRepository.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      data: signals,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUserDetails(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const subscriptions = await this.subscriptionRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    return {
      user,
      subscriptions,
    };
  }
}
