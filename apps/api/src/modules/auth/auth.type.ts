import { AuthResponseDto } from '@vacancy-tracker/shared-types';
import type { Request } from 'express';

export type AccessTokenPayload = {
  sub: string;
  email: string;
};

export type AuthResult = AuthResponseDto & {
  refreshToken: string;
};

export type AuthenticatedRequest = Request & {
  user?: AccessTokenPayload;
};
