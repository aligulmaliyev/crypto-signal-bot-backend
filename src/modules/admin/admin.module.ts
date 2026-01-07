import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { SignalsModule } from '../signals/signals.module';
import { UsersModule } from '../users/users.module';
import { User } from '../users/entities/user.entity';
import { Signal } from '../signals/entities/signal.entity';
import { Subscription } from '../subscriptions/entities/subscription.entity';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([User, Signal, Subscription]),
    SignalsModule,
    UsersModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
