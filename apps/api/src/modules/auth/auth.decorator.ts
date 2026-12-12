import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { IS_PUBLIC_KEY, IS_SESSION_ONLY_KEY } from './auth.const';
import { AccessTokenPayload, AuthenticatedRequest } from './auth.type';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const SessionOnly = () => SetMetadata(IS_SESSION_ONLY_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccessTokenPayload | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
