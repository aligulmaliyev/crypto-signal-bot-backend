import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SignalsService } from './signals.service';
import { SignalsGateway } from './signals.gateway';
import { Signal, SignalStatus } from './entities/signal.entity';
import axios from 'axios';

@Injectable()
export class PriceUpdateService {
  private readonly logger = new Logger(PriceUpdateService.name);

  constructor(
    private signalsService: SignalsService,
    private signalsGateway: SignalsGateway,
    @InjectRepository(Signal)
    private signalRepository: Repository<Signal>,
  ) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async updatePrices() {
    try {
      const activeSignals = await this.signalRepository.find({
        where: { status: SignalStatus.ACTIVE },
      });

      for (const signal of activeSignals) {
        const currentPrice = await this.fetchPrice(signal.coin);

        if (currentPrice) {
          const updatedSignal = await this.signalsService.updatePrice(
            signal.id,
            currentPrice,
          );

          // Emit update via WebSocket
          this.signalsGateway.emitPriceUpdate({
            signalId: signal.id,
            currentPrice,
          });

          // If status changed, emit full signal update
          if (updatedSignal.status !== signal.status) {
            this.signalsGateway.emitSignalUpdate(updatedSignal);
          }
        }
      }

      this.logger.debug(`Updated prices for ${activeSignals.length} signals`);
    } catch (error) {
      this.logger.error('Error updating prices:', error);
    }
  }

  private async fetchPrice(coin: string): Promise<number | null> {
    try {
      // Binance API
      const symbol = coin.replace('/', '');
      const response = await axios.get<{ price: string }>(
        `https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`,
      );

      return parseFloat(response.data.price);
    } catch (error) {
      this.logger.error(
        `Error fetching price for ${coin}:`,
        error instanceof Error ? error.message : String(error),
      );
      return null;
    }
  }
}
