import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TonClient, WalletContractV4, internal } from '@ton/ton';
import { mnemonicToPrivateKey } from '@ton/crypto';

@Injectable()
export class TonRefundService {
  private readonly logger = new Logger(TonRefundService.name);
  private tonClient: TonClient;

  constructor(private configService: ConfigService) {
    const network = this.configService.get<string>('TON_NETWORK') || 'testnet';

    const endpoint =
      network === 'mainnet'
        ? 'https://toncenter.com/api/v2/jsonRPC'
        : 'https://testnet.toncenter.com/api/v2/jsonRPC';

    this.tonClient = new TonClient({
      endpoint,
      apiKey: this.configService.get<string>('TON_API_KEY'),
    });
  }

  async processRefund(
    recipientAddress: string,
    amount: number,
    reason: string,
  ): Promise<{ success: boolean; txHash?: string; error?: string }> {
    try {
      this.logger.log(
        `Processing refund: ${amount} TON to ${recipientAddress}`,
      );

      // Get wallet mnemonic from environment
      const mnemonic = this.configService.get<string>(
        'MERCHANT_WALLET_MNEMONIC',
      );

      if (!mnemonic) {
        throw new Error('MERCHANT_WALLET_MNEMONIC not configured');
      }

      // Convert mnemonic to keys
      const keyPair = await mnemonicToPrivateKey(mnemonic.split(' '));

      // Create wallet contract
      const wallet = WalletContractV4.create({
        workchain: 0,
        publicKey: keyPair.publicKey,
      });

      // Open wallet
      const contract = this.tonClient.open(wallet);

      // Prepare transfer
      const seqno = await contract.getSeqno();

      // Send transaction
      await contract.sendTransfer({
        seqno,
        secretKey: keyPair.secretKey,
        messages: [
          internal({
            value: (amount * 1e9).toString(), // Convert to nanotons
            to: recipientAddress,
            body: `Refund: ${reason}`,
          }),
        ],
      });

      this.logger.log(`Refund transaction sent successfully`);

      // Wait for transaction confirmation (simplified)
      await new Promise((resolve) => setTimeout(resolve, 5000));

      return {
        success: true,
        txHash: 'transaction_hash_here', // Real hash would be from blockchain
      };
    } catch (error) {
      this.logger.error('Error processing refund:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  getRefundFee(): Promise<number> {
    // Estimate transaction fee (typically ~0.01 TON)
    return Promise.resolve(0.01);
  }
}
