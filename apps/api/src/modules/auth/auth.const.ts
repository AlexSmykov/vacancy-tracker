import { DAY_MS, EDITOR_TYPE_CODES, EditorDto, MINUTE_MS } from '@vacancy-tracker/core';

export const ACCESS_TOKEN_LIFETIME_S = (15 * MINUTE_MS) / 1000;
export const REFRESH_TOKEN_LIFETIME_MS = 30 * DAY_MS;

export const REFRESH_COOKIE_NAME = 'refresh_token';

export const IS_PUBLIC_KEY = 'isPublic';
export const IS_SESSION_ONLY_KEY = 'isSessionOnly';

export const USER_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.user, tokenName: null };
