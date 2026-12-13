import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY, IS_SESSION_ONLY_KEY, USER_EDITOR } from './auth.const';
import { AccessTokenPayload, AuthenticatedRequest, AuthenticatedUser } from './auth.type';
import { ApiTokenService } from '../api-token/api-token.service';
import { API_TOKEN_PREFIX } from '../api-token/api-token.const';
import { getRequest, isMcpCall } from './auth.utils';

const TOKEN_TYPE = 'Bearer';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly apiTokenService: ApiTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (isMcpCall(context)) {
      return getRequest(context)?.user !== undefined;
    }

    if (this.hasMetadata(context, IS_PUBLIC_KEY)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractAccessToken(request);

    if (!token) {
      throw new UnauthorizedException('Access token is missing');
    }

    if (token.startsWith(API_TOKEN_PREFIX)) {
      request.user = await this.verifyApiToken(token, context);

      return true;
    }

    try {
      const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token);

      request.user = { ...payload, editor: USER_EDITOR };
    } catch {
      throw new UnauthorizedException('Access token is invalid');
    }

    return true;
  }

  private async verifyApiToken(
    token: string,
    context: ExecutionContext,
  ): Promise<AuthenticatedUser> {
    const user = await this.apiTokenService.authenticate(token);

    if (!user) {
      throw new UnauthorizedException('API token is invalid');
    }

    if (this.hasMetadata(context, IS_SESSION_ONLY_KEY)) {
      throw new ForbiddenException('This action is not available with an API token');
    }

    return user;
  }

  private hasMetadata(context: ExecutionContext, key: string): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }

  private extractAccessToken(request: AuthenticatedRequest): string | null {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];

    return type === TOKEN_TYPE && token ? token : null;
  }
}
