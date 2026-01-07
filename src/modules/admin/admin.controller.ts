import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { SignalsService } from '../signals/signals.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { CacheInterceptor } from '../../common/interceptors';
import { CreateSignalDto, UpdateSignalDto } from '../signals/dto/signal.dto';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
@ApiBearerAuth('JWT-auth')
export class AdminController {
  constructor(
    private adminService: AdminService,
    private signalsService: SignalsService,
  ) {}

  @Get('dashboard')
  @UseInterceptors(CacheInterceptor)
  @ApiOperation({
    summary: 'Get admin dashboard statistics',
    description:
      'Returns overall platform statistics including users, signals, subscriptions, and revenue',
  })
  @ApiResponse({ status: 200, description: 'Returns dashboard stats' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  async getDashboard() {
    return this.adminService.getDashboardStats();
  }

  @Get('users')
  @ApiOperation({
    summary: 'Get all users',
    description: 'Returns paginated list of all users',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiResponse({ status: 200, description: 'Returns paginated users' })
  async getUsers(@Query('page') page = 1, @Query('limit') limit = 20) {
    return this.adminService.getAllUsers(Number(page), Number(limit));
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user details with subscriptions' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Returns user details' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUserDetails(@Param('id') id: string) {
    return this.adminService.getUserDetails(id);
  }

  @Get('signals')
  @ApiOperation({
    summary: 'Get all signals',
    description: 'Returns paginated list of all signals',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Returns paginated signals' })
  async getSignals(@Query('page') page = 1, @Query('limit') limit = 20) {
    return this.adminService.getAllSignals(Number(page), Number(limit));
  }

  @Post('signals')
  @ApiOperation({ summary: 'Create new signal' })
  @ApiResponse({ status: 201, description: 'Signal created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  async createSignal(@Body() createSignalDto: CreateSignalDto) {
    return this.signalsService.create(createSignalDto);
  }

  @Put('signals/:id')
  @ApiOperation({ summary: 'Update signal' })
  @ApiParam({ name: 'id', description: 'Signal UUID' })
  @ApiResponse({ status: 200, description: 'Signal updated successfully' })
  async updateSignal(
    @Param('id') id: string,
    @Body() updateSignalDto: UpdateSignalDto,
  ) {
    return this.signalsService.update(id, updateSignalDto);
  }

  @Put('signals/:id/price')
  @ApiOperation({
    summary: 'Update signal current price',
    description: 'Manually update current price and check for target hits',
  })
  @ApiParam({ name: 'id', description: 'Signal UUID' })
  @ApiResponse({ status: 200, description: 'Price updated successfully' })
  async updateSignalPrice(
    @Param('id') id: string,
    @Body('currentPrice') currentPrice: number,
  ) {
    return this.signalsService.updatePrice(id, currentPrice);
  }

  @Put('signals/:id/close')
  @ApiOperation({
    summary: 'Close signal',
    description: 'Manually close an active signal',
  })
  @ApiParam({ name: 'id', description: 'Signal UUID' })
  @ApiResponse({ status: 200, description: 'Signal closed successfully' })
  async closeSignal(@Param('id') id: string) {
    return this.signalsService.closeSignal(id);
  }
}
