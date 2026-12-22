import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SECOND_MS } from '@vacancy-tracker/core';
import type { Request } from 'express';
import { RedisService } from '../redis/redis.service';
import {
  RATE_LIMIT_KEY,
  RATE_LIMIT_SUBJECT_CODES,
  RATE_LIMIT_TEXT,
  RATE_LIMIT_DATA,
} from './rate-limit.const';
import { RateLimitCode } from './rate-limit.type';
import { getRateLimitKey, getRateLimitSubject } from './rate-limit.utils';

const SUBJECTS = [RATE_LIMIT_SUBJECT_CODES.ip, RATE_LIMIT_SUBJECT_CODES.email];

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const code = this.reflector.get<RateLimitCode>(RATE_LIMIT_KEY, context.getHandler());
    const { limit, windowMs } = RATE_LIMIT_DATA[code];
    const request = context.switchToHttp().getRequest<Request>();

    for (const by of SUBJECTS) {
      const subject = getRateLimitSubject(by, request);

      if (!subject) {
        continue;
      }

      const count = await this.redis.incrementExpiring(
        getRateLimitKey(code, by, subject),
        windowMs / SECOND_MS,
      );

      if (count !== null && count > limit) {
        throw new HttpException(RATE_LIMIT_TEXT, HttpStatus.TOO_MANY_REQUESTS);
      }
    }

    return true;
  }
}
