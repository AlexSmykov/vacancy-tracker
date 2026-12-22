import { ObjectValues } from '@vacancy-tracker/core';
import { RATE_LIMIT_CODES, RATE_LIMIT_SUBJECT_CODES } from './rate-limit.const';

export type RateLimitSubjectCode = ObjectValues<typeof RATE_LIMIT_SUBJECT_CODES>;

export type RateLimitCode = ObjectValues<typeof RATE_LIMIT_CODES>;

export type RateLimitRule = {
  limit: number;
  windowMs: number;
};
