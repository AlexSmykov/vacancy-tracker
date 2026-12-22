import { applyDecorators, HttpStatus, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiError } from '../core/swagger/swagger.decorator';
import { RATE_LIMIT_KEY, RATE_LIMIT_CODES, RATE_LIMIT_TEXT } from './rate-limit.const';
import { RateLimitGuard } from './rate-limit.guard';
import { RateLimitCode } from './rate-limit.type';

export const RateLimit = (code: RateLimitCode = RATE_LIMIT_CODES.frequent) =>
  applyDecorators(
    SetMetadata(RATE_LIMIT_KEY, code),
    UseGuards(RateLimitGuard),
    ApiError(HttpStatus.TOO_MANY_REQUESTS, RATE_LIMIT_TEXT),
  );
