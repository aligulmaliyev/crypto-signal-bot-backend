import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { SubscriptionsService } from './subscriptions.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { CurrentUser } from '../../common/decorators';
import { CacheInterceptor } from '../../common/interceptors';

@ApiTags('Subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private subscriptionsService: SubscriptionsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('my')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get my subscriptions',
    description: 'Returns all subscriptions for the authenticated user',
  })
  @ApiResponse({ status: 200, description: 'Returns subscription list' })
  async getMySubscriptions(@CurrentUser('userId') userId: string) {
    return this.subscriptionsService.findByUserId(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('active')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get active subscription',
    description: 'Returns currently active subscription if exists',
  })
  @ApiResponse({ status: 200, description: 'Returns active subscription' })
  @ApiResponse({ status: 404, description: 'No active subscription found' })
  async getActiveSubscription(@CurrentUser('userId') userId: string) {
    return this.subscriptionsService.findActiveSubscription(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get subscription by ID' })
  @ApiParam({ name: 'id', description: 'Subscription UUID' })
  @ApiResponse({ status: 200, description: 'Returns subscription details' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  async getSubscription(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    const subscription = await this.subscriptionsService.findById(id);

    if (subscription.userId !== userId) {
      throw new Error('Access denied');
    }

    return subscription;
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/auto-renew/disable')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Disable auto-renewal',
    description: 'Turn off automatic subscription renewal',
  })
  @ApiParam({ name: 'id', description: 'Subscription UUID' })
  @ApiResponse({ status: 200, description: 'Auto-renewal disabled' })
  async disableAutoRenew(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.subscriptionsService.cancelAutoRenew(id, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/auto-renew/enable')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Enable auto-renewal',
    description: 'Turn on automatic subscription renewal',
  })
  @ApiParam({ name: 'id', description: 'Subscription UUID' })
  @ApiResponse({ status: 200, description: 'Auto-renewal enabled' })
  async enableAutoRenew(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.subscriptionsService.enableAutoRenew(id, userId);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Get('admin/stats')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get subscription statistics (Admin)',
    description: 'Returns overall subscription and revenue statistics',
  })
  @ApiResponse({ status: 200, description: 'Returns subscription stats' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  async getStats() {
    return this.subscriptionsService.getSubscriptionStats();
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post('admin/:id/refund')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Refund subscription (Admin)',
    description: 'Process refund for a subscription (within 7 days)',
  })
  @ApiParam({ name: 'id', description: 'Subscription UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', example: 'Customer request' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Refund processed successfully' })
  @ApiResponse({ status: 400, description: 'Refund not allowed' })
  async refundSubscription(
    @Param('id') id: string,
    @Body('reason') reason?: string,
  ) {
    return this.subscriptionsService.refundSubscription(id, reason);
  }
}
