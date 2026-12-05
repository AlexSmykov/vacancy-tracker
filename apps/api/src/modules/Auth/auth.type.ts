import { AuthResponseDto } from '@vacancy-tracker/shared-types';

export type AccessTokenPayload = {
  sub: string;
  email: string;
};

export type AuthResult = AuthResponseDto & {
  refreshToken: string;
};
