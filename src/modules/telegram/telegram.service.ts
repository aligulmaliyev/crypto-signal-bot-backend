import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Signal, SignalType } from '../signals/entities/signal.entity';
import type { Subscription } from '../subscriptions/entities/subscription.entity';
import type { User } from '../users/entities/user.entity';

export interface TelegramMessage {
  chatId: number | string;
  text: string;
  parseMode?: 'HTML' | 'Markdown';
  disableWebPagePreview?: boolean;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly botToken: string;
  private readonly apiUrl: string;

  constructor(private configService: ConfigService) {
    this.botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN')!;
    this.apiUrl = `https://api.telegram.org/bot${this.botToken}`;
  }

  async sendMessage(message: TelegramMessage): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiUrl}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: message.chatId,
          text: message.text,
          parse_mode: message.parseMode || 'HTML',
          disable_web_page_preview: message.disableWebPagePreview || false,
        }),
      });

      if (!response.ok) {
        throw new Error(`Telegram API error: ${response.statusText}`);
      }

      this.logger.log(`Message sent to ${message.chatId}`);
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send message: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  async sendSignalNotification(
    telegramId: number,
    signal: Signal,
  ): Promise<boolean> {
    const emoji = signal.type === SignalType.LONG ? '📈' : '📉';
    const targets = signal.targets
      .map((t, i) => `TP${i + 1}: <b>${t}</b>`)
      .join('\n');

    const message = `
${emoji} <b>NEW SIGNAL</b> ${emoji}

<b>Coin:</b> ${signal.coin}
<b>Type:</b> ${signal.type}
<b>Entry:</b> ${signal.entry}

<b>Targets:</b>
${targets}

<b>Stop Loss:</b> ${signal.stopLoss}
${signal.leverage ? `<b>Leverage:</b> ${signal.leverage}x` : ''}

${signal.analysis ? `\n<b>Analysis:</b>\n${signal.analysis}` : ''}

⏰ <i>${new Date().toLocaleString()}</i>
    `.trim();

    return this.sendMessage({
      chatId: telegramId,
      text: message,
      parseMode: 'HTML',
    });
  }

  async sendPaymentNotification(
    telegramId: number,
    subscription: Subscription,
  ): Promise<boolean> {
    const message = `
✅ <b>Payment Successful!</b>

<b>Subscription:</b> ${subscription.tier}
<b>Amount:</b> ${subscription.amount} TON
<b>Valid Until:</b> ${new Date(subscription.endDate).toLocaleDateString()}

Thank you for your purchase! 🎉
Premium signals are now available.
    `.trim();

    return this.sendMessage({
      chatId: telegramId,
      text: message,
      parseMode: 'HTML',
    });
  }

  async sendSubscriptionExpiry(
    telegramId: number,
    subscription: Subscription,
  ): Promise<boolean> {
    const daysLeft = Math.ceil(
      (new Date(subscription.endDate).getTime() - Date.now()) /
        (1000 * 60 * 60 * 24),
    );

    const message = `
⚠️ <b>Subscription Expiring Soon</b>

Your <b>${subscription.tier}</b> subscription expires in <b>${daysLeft} days</b>.

Renew now to continue enjoying premium signals!
    `.trim();

    return this.sendMessage({
      chatId: telegramId,
      text: message,
      parseMode: 'HTML',
    });
  }

  async sendAdminInvoice(
    adminIds: string,
    payment: Subscription,
    user: User,
  ): Promise<boolean> {
    const adminIdArray = adminIds.split(',').map((id) => parseInt(id.trim()));

    const invoice = `
💰 <b>NEW PAYMENT RECEIVED</b>

<b>User:</b> ${user.firstName} ${user.lastName || ''}
<b>Telegram ID:</b> ${user.telegramId}
<b>Username:</b> @${user.username || 'N/A'}

<b>Subscription:</b> ${payment.tier}
<b>Amount:</b> ${payment.amount} TON
<b>Status:</b> ${payment.status}

<b>Transaction Hash:</b>
<code>${payment.transactionHash || 'Pending'}</code>

<b>Valid Period:</b>
${new Date(payment.startDate).toLocaleDateString()} - ${new Date(payment.endDate).toLocaleDateString()}

<b>Payment ID:</b> <code>${payment.id}</code>
    `.trim();

    let allSent = true;
    for (const adminId of adminIdArray) {
      const sent = await this.sendMessage({
        chatId: adminId,
        text: invoice,
        parseMode: 'HTML',
      });
      if (!sent) allSent = false;
    }

    return allSent;
  }

  async sendAdminSignalCreated(
    adminIds: string,
    signal: Signal,
  ): Promise<boolean> {
    const adminIdArray = adminIds.split(',').map((id) => parseInt(id.trim()));

    const message = `
✅ <b>Signal Created Successfully</b>

<b>Coin:</b> ${signal.coin}
<b>Type:</b> ${signal.type}
<b>Entry:</b> ${signal.entry}
<b>Targets:</b> ${signal.targets.join(', ')}
<b>Stop Loss:</b> ${signal.stopLoss}

<b>Visible To:</b> ${signal.visibleTo.join(', ')}
<b>Premium:</b> ${signal.isPremium ? 'Yes' : 'No'}

<b>Signal ID:</b> <code>${signal.id}</code>
    `.trim();

    let allSent = true;
    for (const adminId of adminIdArray) {
      const sent = await this.sendMessage({
        chatId: adminId,
        text: message,
        parseMode: 'HTML',
      });
      if (!sent) allSent = false;
    }

    return allSent;
  }

  async sendTargetHitNotification(
    telegramId: number,
    signal: Signal,
    targetIndex: number,
  ): Promise<boolean> {
    const message = `
🎯 <b>TARGET HIT!</b>

<b>Coin:</b> ${signal.coin}
<b>Target ${targetIndex + 1}:</b> ${signal.targets[targetIndex]}
<b>Current Price:</b> ${signal.currentPrice}

${targetIndex === signal.targets.length - 1 ? '🎉 All targets hit! Congratulations!' : `Targets remaining: ${signal.targets.length - targetIndex - 1}`}
    `.trim();

    return this.sendMessage({
      chatId: telegramId,
      text: message,
      parseMode: 'HTML',
    });
  }

  async sendStopLossHit(telegramId: number, signal: Signal): Promise<boolean> {
    const message = `
🛑 <b>STOP LOSS HIT</b>

<b>Coin:</b> ${signal.coin}
<b>Stop Loss:</b> ${signal.stopLoss}
<b>Current Price:</b> ${signal.currentPrice}

Signal closed. Better luck next time! 💪
    `.trim();

    return this.sendMessage({
      chatId: telegramId,
      text: message,
      parseMode: 'HTML',
    });
  }
}
