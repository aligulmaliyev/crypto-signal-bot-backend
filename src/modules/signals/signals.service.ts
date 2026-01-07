import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Signal, SignalStatus, SignalType } from './entities/signal.entity';
import { CreateSignalDto, UpdateSignalDto } from './dto/signal.dto';
import { SubscriptionTier } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { TelegramService } from '../telegram/telegram.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SignalsService {
  constructor(
    @InjectRepository(Signal)
    private signalRepository: Repository<Signal>,
    @Inject(forwardRef(() => UsersService))
    private usersService: UsersService,
    private telegramService: TelegramService,
    private configService: ConfigService,
  ) {}

  async create(createSignalDto: CreateSignalDto): Promise<Signal> {
    const signal = this.signalRepository.create({
      ...createSignalDto,
      visibleTo: createSignalDto.visibleTo || [
        SubscriptionTier.FREE,
        SubscriptionTier.BASIC,
        SubscriptionTier.PRO,
        SubscriptionTier.VIP,
      ],
      currentPrice: createSignalDto.entry,
      hitTargets: [],
    });

    const savedSignal = await this.signalRepository.save(signal);

    // Send notification to admin
    const adminIds = this.configService.get<string>('ADMIN_TELEGRAM_IDS');
    if (adminIds) {
      await this.telegramService.sendAdminSignalCreated(adminIds, savedSignal);
    }

    // Send notification to eligible users
    await this.notifyUsersAboutNewSignal(savedSignal);

    return savedSignal;
  }

  private async notifyUsersAboutNewSignal(signal: Signal) {
    try {
      // Get all users with matching subscription tiers
      const users = await this.usersService.findUsersByTiers(signal.visibleTo);

      for (const user of users) {
        await this.telegramService.sendSignalNotification(
          user.telegramId,
          signal,
        );
      }

      console.log(`Notified ${users.length} users about new signal`);
    } catch (error) {
      console.error('Error notifying users:', error);
    }
  }

  async updatePrice(id: string, currentPrice: number): Promise<Signal> {
    const signal = await this.findById(id);
    signal.currentPrice = currentPrice;

    // Check for target hits
    const newTargetsHit: number[] = [];
    signal.targets.forEach((target, index) => {
      if (signal.hitTargets.includes(index)) return;

      const isHit =
        signal.type === SignalType.LONG
          ? currentPrice >= target
          : currentPrice <= target;

      if (isHit) {
        newTargetsHit.push(index);
        signal.hitTargets.push(index);
      }
    });

    // Update status based on hits
    if (signal.hitTargets.length === signal.targets.length) {
      signal.status = SignalStatus.CLOSED;
    } else if (signal.hitTargets.length === 3) {
      signal.status = SignalStatus.HIT_TP3;
    } else if (signal.hitTargets.length === 2) {
      signal.status = SignalStatus.HIT_TP2;
    } else if (signal.hitTargets.length === 1) {
      signal.status = SignalStatus.HIT_TP1;
    }

    // Check for stop loss
    const isStopLossHit =
      signal.type === SignalType.LONG
        ? currentPrice <= signal.stopLoss
        : currentPrice >= signal.stopLoss;

    if (isStopLossHit && signal.status !== SignalStatus.CLOSED) {
      signal.status = SignalStatus.STOPPED;
      await this.notifyUsersAboutStopLoss(signal);
    }

    // Notify users about new target hits
    if (newTargetsHit.length > 0) {
      for (const targetIndex of newTargetsHit) {
        await this.notifyUsersAboutTargetHit(signal, targetIndex);
      }
    }

    return this.signalRepository.save(signal);
  }

  private async notifyUsersAboutTargetHit(signal: Signal, targetIndex: number) {
    try {
      const users = await this.usersService.findUsersByTiers(signal.visibleTo);

      for (const user of users) {
        await this.telegramService.sendTargetHitNotification(
          user.telegramId,
          signal,
          targetIndex,
        );
      }
    } catch (error) {
      console.error('Error notifying about target hit:', error);
    }
  }

  private async notifyUsersAboutStopLoss(signal: Signal) {
    try {
      const users = await this.usersService.findUsersByTiers(signal.visibleTo);

      for (const user of users) {
        await this.telegramService.sendStopLossHit(user.telegramId, signal);
      }
    } catch (error) {
      console.error('Error notifying about stop loss:', error);
    }
  }

  // ... rest of existing methods
  async findAll(userTier: SubscriptionTier): Promise<Signal[]> {
    return this.signalRepository.find({
      where: {
        visibleTo: In([userTier]),
      },
      order: { createdAt: 'DESC' },
    });
  }

  async findActive(userTier: SubscriptionTier): Promise<Signal[]> {
    return this.signalRepository.find({
      where: {
        status: In([
          SignalStatus.ACTIVE,
          SignalStatus.HIT_TP1,
          SignalStatus.HIT_TP2,
          SignalStatus.HIT_TP3,
        ]),
        visibleTo: In([userTier]),
      },
      order: { createdAt: 'DESC' },
    });
  }

  async findById(id: string): Promise<Signal> {
    const signal = await this.signalRepository.findOne({ where: { id } });
    if (!signal) {
      throw new NotFoundException('Signal not found');
    }
    return signal;
  }

  async update(id: string, updateSignalDto: UpdateSignalDto): Promise<Signal> {
    const signal = await this.findById(id);
    Object.assign(signal, updateSignalDto);
    return this.signalRepository.save(signal);
  }

  async closeSignal(id: string): Promise<Signal> {
    const signal = await this.findById(id);
    signal.status = SignalStatus.CLOSED;
    return this.signalRepository.save(signal);
  }

  async getStatistics() {
    const [signals, total] = await this.signalRepository.findAndCount();

    const active = signals.filter((s) =>
      [
        SignalStatus.ACTIVE,
        SignalStatus.HIT_TP1,
        SignalStatus.HIT_TP2,
        SignalStatus.HIT_TP3,
      ].includes(s.status),
    ).length;

    const closed = signals.filter(
      (s) => s.status === SignalStatus.CLOSED,
    ).length;
    const stopped = signals.filter(
      (s) => s.status === SignalStatus.STOPPED,
    ).length;

    const winRate =
      total > 0 ? ((closed / (closed + stopped)) * 100).toFixed(2) : 0;

    return {
      total,
      active,
      closed,
      stopped,
      winRate: parseFloat(winRate as string),
    };
  }
}
