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

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterRequestDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    return this.sendSession(await this.authService.register(dto, userAgent ?? null), response);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginRequestDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    return this.sendSession(await this.authService.login(dto, userAgent ?? null), response);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const refreshToken = request.cookies[REFRESH_COOKIE_NAME];

    return this.sendSession(
      await this.authService.refresh(
        typeof refreshToken === 'string' ? refreshToken : null,
        userAgent ?? null,
      ),
      response,
    );
  }

  private sendSession(result: AuthResult, response: Response): AuthResponseDto {
    const { refreshToken, ...session } = result;

    response.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
      maxAge: REFRESH_TOKEN_LIFETIME_MS,
    });

    return session;
  }
}
