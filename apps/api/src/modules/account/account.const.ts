import { APP_EVENT_TYPE_CODES, MINUTE_MS, UserEvent } from '@vacancy-tracker/core';
import { UserCodeType } from '../../generated/prisma/client';

export const ACCOUNT_MAIL_COOLDOWN_MS = 2 * MINUTE_MS;
export const ACCOUNT_CODE_MAX_ATTEMPTS = 5;

export const ACCOUNT_CODE_EVENT_TYPES: Record<UserCodeType, UserEvent['type']> = {
  [UserCodeType.emailVerification]: APP_EVENT_TYPE_CODES.userEmailVerificationRequested,
  [UserCodeType.passwordReset]: APP_EVENT_TYPE_CODES.userPasswordResetRequested,
};

export const ACCOUNT_CODE_INVALID_TEXT = 'The code is invalid or expired';
export const ACCOUNT_MAIL_COOLDOWN_TEXT = 'Wait 2 minutes before asking for another email';
export const ACCOUNT_EMAIL_VERIFIED_TEXT = 'Email is already confirmed';
export const ACCOUNT_EMAIL_NOT_VERIFIED_TEXT = 'Confirm your email to turn on notifications';
