import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators';
import { CacheInterceptor } from '../../common/interceptors';
import { TradeResult } from './entities/user-stats.entity';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Returns user profile' })
  async getProfile(@CurrentUser('userId') userId: string) {
    return this.usersService.findById(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('stats')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get user trading statistics' })
  @ApiResponse({ status: 200, description: 'Returns user stats' })
  async getStats(@CurrentUser('userId') userId: string) {
    return this.usersService.getUserStats(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('signal-results')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get user signal results history' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getSignalResults(
    @CurrentUser('userId') userId: string,
    @Query('limit') limit = 20,
  ) {
    return this.usersService.getSignalResults(userId, Number(limit));
  }

  @UseGuards(JwtAuthGuard)
  @Post('record-result')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Record signal trade result' })
  @ApiResponse({ status: 201, description: 'Result recorded successfully' })
  async recordResult(
    @CurrentUser('userId') userId: string,
    @Body()
    body: {
      signalId: string;
      result: TradeResult;
      profitLossPercentage: number;
      entryPrice: number;
      exitPrice: number;
    },
  ) {
    return this.usersService.recordSignalResult(
      userId,
      body.signalId,
      body.result,
      body.profitLossPercentage,
      body.entryPrice,
      body.exitPrice,
    );
  }
}
