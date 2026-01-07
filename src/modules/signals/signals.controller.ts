import {
  Controller,
  Get,
  Post,
  Put,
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
import { SignalsService } from './signals.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { CurrentUser } from '../../common/decorators';
import { CacheInterceptor } from '../../common/interceptors';
import { CreateSignalDto, UpdateSignalDto } from './dto/signal.dto';
import { UsersService } from '../users/users.service';

@ApiTags('Signals')
@Controller('signals')
export class SignalsController {
  constructor(
    private signalsService: SignalsService,
    private usersService: UsersService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all signals for authenticated user' })
  @ApiResponse({ status: 200, description: 'Returns list of signals' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@CurrentUser('userId') userId: string) {
    const user = await this.usersService.findById(userId);
    return this.signalsService.findAll(user.subscriptionTier);
  }

  @UseGuards(JwtAuthGuard)
  @Get('active')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get active signals only' })
  @ApiResponse({ status: 200, description: 'Returns active signals' })
  async findActive(@CurrentUser('userId') userId: string) {
    const user = await this.usersService.findById(userId);
    return this.signalsService.findActive(user.subscriptionTier);
  }

  @UseGuards(JwtAuthGuard)
  @Get('stats')
  @UseInterceptors(CacheInterceptor)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get signal statistics' })
  @ApiResponse({ status: 200, description: 'Returns signal stats' })
  async getStats() {
    return this.signalsService.getStatistics();
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get signal by ID' })
  @ApiParam({ name: 'id', description: 'Signal UUID' })
  @ApiResponse({ status: 200, description: 'Returns signal details' })
  @ApiResponse({ status: 404, description: 'Signal not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    const user = await this.usersService.findById(userId);
    const signal = await this.signalsService.findById(id);

    if (!signal.visibleTo.includes(user.subscriptionTier)) {
      throw new Error('Subscription required');
    }

    return signal;
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create new signal (Admin only)' })
  @ApiResponse({ status: 201, description: 'Signal created successfully' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async create(@Body() createSignalDto: CreateSignalDto) {
    return this.signalsService.create(createSignalDto);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Put(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update signal (Admin only)' })
  @ApiParam({ name: 'id', description: 'Signal UUID' })
  @ApiResponse({ status: 200, description: 'Signal updated successfully' })
  async update(
    @Param('id') id: string,
    @Body() updateSignalDto: UpdateSignalDto,
  ) {
    return this.signalsService.update(id, updateSignalDto);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Put(':id/close')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Close signal (Admin only)' })
  @ApiParam({ name: 'id', description: 'Signal UUID' })
  async close(@Param('id') id: string) {
    return this.signalsService.closeSignal(id);
  }
}
