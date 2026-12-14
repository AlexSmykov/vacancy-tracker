import { AuthSessionDto, EditorDto } from '@vacancy-tracker/core';
import type { Request } from 'express';

export type AccessTokenPayload = {
  sub: string;
  email: string;
};

export type AuthenticatedUser = AccessTokenPayload & {
  editor: EditorDto;
};

export type AuthResult = AuthSessionDto & {
  refreshToken: string;
};

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
};
