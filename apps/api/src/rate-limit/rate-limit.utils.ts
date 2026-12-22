import { checkExhausted } from '@vacancy-tracker/core';
import type { Request } from 'express';
import { hashToken } from '../core/hash/hash.utils';
import { RATE_LIMIT_KEY_PREFIX, RATE_LIMIT_SUBJECT_CODES } from './rate-limit.const';
import { RateLimitCode, RateLimitSubjectCode } from './rate-limit.type';

export function getRateLimitSubject(
  subject: RateLimitSubjectCode,
  request: Request,
): string | null {
  switch (subject) {
    case RATE_LIMIT_SUBJECT_CODES.ip:
      return request.ip ?? null;

    case RATE_LIMIT_SUBJECT_CODES.email:
      return getEmailSubject(request.body);

    default:
      return checkExhausted(subject);
  }
}

export function getRateLimitKey(
  code: RateLimitCode,
  by: RateLimitSubjectCode,
  subject: string,
): string {
  return `${RATE_LIMIT_KEY_PREFIX}:${code}:${by}:${subject}`;
}

function getEmailSubject(body: unknown): string | null {
  const email: unknown = (body as { email?: unknown } | null | undefined)?.email;

  if (typeof email !== 'string') {
    return null;
  }

  const normalized = email.trim().toLowerCase();

  return normalized ? hashToken(normalized) : null;
}
