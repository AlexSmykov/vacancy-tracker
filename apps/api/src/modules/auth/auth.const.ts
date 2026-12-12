import { DAY_MS, MINUTE_MS } from '@vacancy-tracker/core';

export const ACCESS_TOKEN_LIFETIME_S = (15 * MINUTE_MS) / 1000;
export const REFRESH_TOKEN_LIFETIME_MS = 30 * DAY_MS;

export const IS_PUBLIC_KEY = 'isPublic';
export const IS_SESSION_ONLY_KEY = 'isSessionOnly';
