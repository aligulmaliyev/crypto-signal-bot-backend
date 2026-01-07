import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User, SubscriptionTier } from './entities/user.entity';
import { TradeResult, UserSignalResult } from './entities/user-stats.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(UserSignalResult)
    private userSignalResultRepository: Repository<UserSignalResult>,
  ) {}

  async create(userData: Partial<User>): Promise<User> {
    const user = this.userRepository.create(userData);
    return this.userRepository.save(user);
  }

  async findByTelegramId(telegramId: number): Promise<User | null> {
    return this.userRepository.findOne({ where: { telegramId } });
  }

  async findById(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findUsersByTiers(tiers: string[]): Promise<User[]> {
    return this.userRepository.find({
      where: {
        subscriptionTier: In(tiers as SubscriptionTier[]),
        isActive: true,
      },
    });
  }

  async updateSubscription(
    userId: string,
    tier: SubscriptionTier,
    expiry: Date | null,
  ): Promise<User> {
    const user = await this.findById(userId);
    user.subscriptionTier = tier;
    user.subscriptionExpiry = expiry;
    return this.userRepository.save(user);
  }

  async recordSignalResult(
    userId: string,
    signalId: string,
    result: TradeResult,
    profitLossPercentage: number,
    entryPrice: number,
    exitPrice: number,
  ) {
    const signalResult = this.userSignalResultRepository.create({
      userId,
      signalId,
      result,
      profitLossPercentage,
      entryPrice,
      exitPrice,
    });

    return this.userSignalResultRepository.save(signalResult);
  }

  async getUserStats(userId: string) {
    await this.findById(userId);

    // Get all user's signal results
    const results = await this.userSignalResultRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    const totalSignals = results.length;
    const successfulSignals = results.filter(
      (r) => r.result === TradeResult.WIN,
    ).length;
    const failedSignals = results.filter(
      (r) => r.result === TradeResult.LOSS,
    ).length;
    const breakevenSignals = results.filter(
      (r) => r.result === TradeResult.BREAKEVEN,
    ).length;

    const winRate =
      totalSignals > 0 ? (successfulSignals / totalSignals) * 100 : 0;

    // Calculate total profit
    const totalProfit = results.reduce(
      (sum, r) => sum + Number(r.profitLossPercentage),
      0,
    );

    // Calculate average profit per trade
    const avgProfit = totalSignals > 0 ? totalProfit / totalSignals : 0;

    // Best and worst trades
    const sortedByProfit = [...results].sort(
      (a, b) => Number(b.profitLossPercentage) - Number(a.profitLossPercentage),
    );

    const bestTrade = sortedByProfit[0];
    const worstTrade = sortedByProfit[sortedByProfit.length - 1];

    // Recent performance (last 10 trades)
    const recentTrades = results.slice(0, 10);
    const recentWinRate =
      recentTrades.length > 0
        ? (recentTrades.filter((r) => r.result === TradeResult.WIN).length /
            recentTrades.length) *
          100
        : 0;

    return {
      totalSignals,
      successfulSignals,
      failedSignals,
      breakevenSignals,
      winRate: Math.round(winRate * 10) / 10,
      totalProfit: Math.round(totalProfit * 100) / 100,
      avgProfit: Math.round(avgProfit * 100) / 100,
      bestTrade: bestTrade
        ? {
            profit: Number(bestTrade.profitLossPercentage),
            signalId: bestTrade.signalId,
            date: bestTrade.createdAt,
          }
        : null,
      worstTrade: worstTrade
        ? {
            loss: Number(worstTrade.profitLossPercentage),
            signalId: worstTrade.signalId,
            date: worstTrade.createdAt,
          }
        : null,
      recentPerformance: {
        trades: recentTrades.length,
        winRate: Math.round(recentWinRate * 10) / 10,
      },
    };
  }

  async getSignalResults(userId: string, limit = 20) {
    return this.userSignalResultRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }
}
