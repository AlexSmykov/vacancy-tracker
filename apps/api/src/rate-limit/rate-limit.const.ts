import { HOUR_MS, MINUTE_MS } from '@vacancy-tracker/core';
import type { RateLimitCode, RateLimitRule } from './rate-limit.type';

export const RATE_LIMIT_KEY = 'rateLimit';
export const RATE_LIMIT_KEY_PREFIX = 'rate-limit';
export const RATE_LIMIT_TEXT = 'Too many requests. Try again later';

export const RATE_LIMIT_SUBJECT_CODES = {
  ip: 'ip',
  email: 'email',
} as const;

export const RATE_LIMIT_CODES = {
  frequent: 'frequent',
  occasional: 'occasional',
  rare: 'rare',
} as const;

export const RATE_LIMIT_DATA: Record<RateLimitCode, RateLimitRule> = {
  [RATE_LIMIT_CODES.frequent]: { limit: 20, windowMs: 10 * MINUTE_MS },
  [RATE_LIMIT_CODES.occasional]: { limit: 10, windowMs: HOUR_MS },
  [RATE_LIMIT_CODES.rare]: { limit: 5, windowMs: HOUR_MS },
};
