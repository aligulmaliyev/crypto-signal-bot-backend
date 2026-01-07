import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticatedRequest } from '../strategies/jwt.strategy';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user || !user.telegramId) {
      throw new ForbiddenException('User not authenticated');
    }

    const adminIdsStr = this.configService.get<string>('ADMIN_TELEGRAM_IDS');

    if (!adminIdsStr) {
      throw new Error('ADMIN_TELEGRAM_IDS not configured');
    }

    const adminTelegramIds = adminIdsStr
      .split(',')
      .map((id) => parseInt(id.trim(), 10))
      .filter((id) => !isNaN(id));

    if (!adminTelegramIds.includes(user.telegramId)) {
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }
}
