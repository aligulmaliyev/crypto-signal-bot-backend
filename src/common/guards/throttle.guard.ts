import { Injectable } from '@nestjs/common';
import { ThrottlerGuard as NestThrottlerGuard } from '@nestjs/throttler';

interface TrackedRequest {
  user?: { id?: string };
  ip: string;
}

@Injectable()
export class ThrottleGuard extends NestThrottlerGuard {
  protected getTracker(req: Record<string, any>): Promise<string> {
    const { user, ip } = req as TrackedRequest;
    // Track by user ID if authenticated, otherwise by IP
    return Promise.resolve(user?.id || ip);
  }
}
