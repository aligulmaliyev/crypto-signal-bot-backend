import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TonClient, Address } from '@ton/ton';

@Injectable()
export class TonVerificationService {
  private readonly logger = new Logger(TonVerificationService.name);
  private tonClient: TonClient;
  private merchantAddress: Address;

  constructor(private configService: ConfigService) {
    const network = this.configService.get<string>('TON_NETWORK') || 'testnet';
    const merchantWallet = this.configService.get<string>('MERCHANT_WALLET');

    if (!merchantWallet) {
      throw new Error('MERCHANT_WALLET not configured');
    }

    // Initialize TON Client
    const endpoint =
      network === 'mainnet'
        ? 'https://toncenter.com/api/v2/jsonRPC'
        : 'https://testnet.toncenter.com/api/v2/jsonRPC';

    this.tonClient = new TonClient({
      endpoint,
      apiKey: this.configService.get<string>('TON_API_KEY'),
    });

    this.merchantAddress = Address.parse(merchantWallet);
  }

  async verifyTransaction(
    txHash: string,
    expectedAmount: number,
    comment: string,
  ): Promise<{ isValid: boolean; actualAmount?: number; sender?: string }> {
    try {
      // Get transaction by hash
      const transactions = await this.tonClient.getTransactions(
        this.merchantAddress,
        {
          limit: 100,
        },
      );

      // Find transaction with matching hash
      const transaction = transactions.find((tx) => {
        const hash = tx.hash().toString('hex');
        return hash === txHash || hash === txHash.replace('0x', '');
      });

      if (!transaction) {
        this.logger.warn(`Transaction not found: ${txHash}`);
        return { isValid: false };
      }

      // Parse transaction
      const inMsg = transaction.inMessage;
      if (!inMsg || inMsg.info.type !== 'internal') {
        this.logger.warn('Invalid transaction type');
        return { isValid: false };
      }

      // Check amount (convert from nanotons)
      const actualAmount = Number(inMsg.info.value.coins) / 1e9;
      const amountMatches = Math.abs(actualAmount - expectedAmount) < 0.01;

      if (!amountMatches) {
        this.logger.warn(
          `Amount mismatch: expected ${expectedAmount}, got ${actualAmount}`,
        );
        return { isValid: false, actualAmount };
      }

      // Check comment/memo
      const body = inMsg.body;
      let txComment = '';

      if (body.hash().toString('hex') !== '0'.repeat(64)) {
        try {
          const slice = body.beginParse();
          const op = slice.loadUint(32);
          if (op === 0) {
            txComment = slice.loadStringTail();
          }
        } catch {
          this.logger.warn('Could not parse transaction comment');
        }
      }

      const commentMatches = txComment.includes(comment);

      if (!commentMatches) {
        this.logger.warn(
          `Comment mismatch: expected "${comment}", got "${txComment}"`,
        );
      }

      // Get sender address
      const sender = inMsg.info.src?.toString();

      const isValid = amountMatches && commentMatches;

      return {
        isValid,
        actualAmount,
        sender,
      };
    } catch (error) {
      this.logger.error('Error verifying TON transaction:', error);
      return { isValid: false };
    }
  }

  async getTransactionStatus(
    txHash: string,
  ): Promise<'pending' | 'confirmed' | 'not_found'> {
    try {
      const transactions = await this.tonClient.getTransactions(
        this.merchantAddress,
        {
          limit: 100,
        },
      );

      const transaction = transactions.find((tx) => {
        const hash = tx.hash().toString('hex');
        return hash === txHash || hash === txHash.replace('0x', '');
      });

      if (!transaction) {
        return 'not_found';
      }

      // Check if transaction is confirmed (has enough confirmations)
      const now = Math.floor(Date.now() / 1000);
      const txTime = transaction.now;
      const confirmationTime = now - txTime;

      // Consider confirmed after 1 minute
      return confirmationTime > 60 ? 'confirmed' : 'pending';
    } catch (error) {
      this.logger.error('Error getting transaction status:', error);
      return 'not_found';
    }
  }

  async getBalance(): Promise<number> {
    try {
      const balance = await this.tonClient.getBalance(this.merchantAddress);
      return Number(balance) / 1e9;
    } catch (error) {
      this.logger.error('Error getting balance:', error);
      return 0;
    }
  }
}
