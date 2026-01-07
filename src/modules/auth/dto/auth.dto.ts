import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class TelegramAuthDto {
  @ApiProperty({
    description: 'Telegram Web App init data',
    example: 'query_id=AAH...&user=%7B%22id%22...',
  })
  @IsString()
  initData: string;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'JWT access token' })
  access_token: string;

  @ApiProperty({ description: 'User information' })
  user: {
    id: string;
    telegramId: number;
    firstName: string;
    username?: string;
    subscriptionTier: string;
  };
}
