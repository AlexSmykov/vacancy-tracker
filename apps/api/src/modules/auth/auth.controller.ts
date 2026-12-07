import { Body, Controller, Headers, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import {
  AuthResponseDto,
  LoginRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/shared-types';
import type { Request, Response } from 'express';
import { REFRESH_TOKEN_LIFETIME_MS } from './auth.const';
import { AuthService } from './auth.service';
import { AuthResult } from './auth.type';
import { Public } from './auth.decorator';

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: REFRESH_COOKIE_PATH,
} as const;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  async register(
    @Body() dto: RegisterRequestDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    return this.sendSession(await this.authService.register(dto, userAgent ?? null), response);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginRequestDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    return this.sendSession(await this.authService.login(dto, userAgent ?? null), response);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    return this.sendSession(
      await this.authService.refresh(this.extractRefreshToken(request), userAgent ?? null),
      response,
    );
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.clearSession(response);
    return await this.authService.logout(this.extractRefreshToken(request));
  }

  private extractRefreshToken(request: Request): string | null {
    const refreshToken = request.cookies[REFRESH_COOKIE_NAME];

    return typeof refreshToken === 'string' ? refreshToken : null;
  }

  private sendSession(result: AuthResult, response: Response): AuthResponseDto {
    const { refreshToken, ...session } = result;

    response.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: REFRESH_TOKEN_LIFETIME_MS,
    });

    return session;
  }

  private clearSession(response: Response): void {
    response.clearCookie(REFRESH_COOKIE_NAME, COOKIE_OPTIONS);

    return;
  }
}
