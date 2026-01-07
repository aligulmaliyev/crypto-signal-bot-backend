import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { CurrentUser } from '../../common/decorators';
import { CacheInterceptor } from '../../common/interceptors';
import {
  CreatePaymentDto,
  VerifyPaymentDto,
  PaymentResponseDto,
} from './dto/payment.dto';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @UseGuards(JwtAuthGuard)
  @Post('create')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Create payment for subscription',
    description: 'Generate payment link for TON cryptocurrency payment',
  })
  @ApiResponse({
    status: 201,
    description: 'Payment created successfully',
    type: PaymentResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async createPayment(
    @CurrentUser('userId') userId: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.createPayment(userId, dto.tier);
  }

  @UseGuards(JwtAuthGuard)
  @Post('verify')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Verify payment transaction',
    description: 'Verify TON blockchain transaction and activate subscription',
  })
  @ApiResponse({ status: 200, description: 'Payment verified successfully' })
  @ApiResponse({ status: 400, description: 'Payment verification failed' })
  async verifyPayment(@Body() dto: VerifyPaymentDto) {
    return this.paymentsService.verifyPayment(
      dto.subscriptionId,
      dto.transactionHash,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('status/:subscriptionId')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Check payment status' })
  @ApiParam({ name: 'subscriptionId', description: 'Subscription UUID' })
  async checkStatus(@Param('subscriptionId') subscriptionId: string) {
    return this.paymentsService.checkPaymentStatus(subscriptionId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('history')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get payment history' })
  @ApiResponse({ status: 200, description: 'Returns user payment history' })
  async getHistory(@CurrentUser('userId') userId: string) {
    return this.paymentsService.getSubscriptionHistory(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cancel/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cancel auto-renewal' })
  @ApiParam({ name: 'id', description: 'Subscription UUID' })
  async cancelSubscription(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.paymentsService.cancelSubscription(id, userId);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Get('merchant/balance')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get merchant wallet balance (Admin only)' })
  @ApiResponse({ status: 200, description: 'Returns TON balance' })
  async getMerchantBalance() {
    return this.paymentsService.getMerchantBalance();
  }
}
