import { Body, Controller, HttpCode, HttpStatus, Post, Put, Req, Res } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { AuthSessionDto } from '@vacancy-tracker/core';
import type { Request, Response } from 'express';
import { ApiError, ApiProtected } from '../../core/swagger/swagger.decorator';
import { REFRESH_COOKIE_NAME, REFRESH_TOKEN_LIFETIME_MS } from './auth.const';
import { AuthService } from './auth.service';
import { AccessTokenPayload, AuthResult } from './auth.type';
import { CurrentUser, Public, SessionOnly, UserAgent } from './auth.decorator';
import {
  AuthResponseDto,
  LoginValidatedDto,
  PasswordChangeValidatedDto,
  PasswordResetConfirmValidatedDto,
  PasswordResetRequestValidatedDto,
  RegisterValidatedDto,
} from './auth.dto';
import { ACCOUNT_CODE_INVALID_TEXT } from '../account/account.const';
import { RATE_LIMIT_CODES } from '../../rate-limit/rate-limit.const';
import { RateLimit } from '../../rate-limit/rate-limit.decorator';

const REFRESH_COOKIE_PATH = '/api/auth';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: REFRESH_COOKIE_PATH,
} as const;
const SESSION_TEXT = `Also sets the httpOnly cookie "${REFRESH_COOKIE_NAME}" with the refresh token.`;
const INVALID_BODY_TEXT = 'The request body is invalid';

@ApiTags(API_TAGS.auth)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Create an account and sign in', description: SESSION_TEXT })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @ApiError(HttpStatus.CONFLICT, 'User with this email already exists')
  @Public()
  @RateLimit()
  @Post('register')
  async register(
    @Body() dto: RegisterValidatedDto,
    @UserAgent() userAgent: string | null,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionDto> {
    return this.sendSession(await this.authService.register(dto, userAgent), response);
  }

  @ApiOperation({ summary: 'Sign in', description: SESSION_TEXT })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @ApiError(HttpStatus.UNAUTHORIZED, 'Invalid email or password')
  @Public()
  @RateLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginValidatedDto,
    @UserAgent() userAgent: string | null,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionDto> {
    return this.sendSession(await this.authService.login(dto, userAgent), response);
  }

  @ApiOperation({
    summary: 'Get a new access token',
    description: `Reads the refresh token from the cookie and replaces it with a new one. ${SESSION_TEXT}`,
  })
  @ApiCookieAuth()
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiError(HttpStatus.UNAUTHORIZED, 'Refresh token is missing or invalid')
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @UserAgent() userAgent: string | null,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionDto> {
    return this.sendSession(
      await this.authService.refresh(this.extractRefreshToken(request), userAgent),
      response,
    );
  }

  @ApiOperation({
    summary: 'Sign out',
    description: 'Revokes the refresh token from the cookie and clears the cookie.',
  })
  @ApiCookieAuth()
  @ApiNoContentResponse({ description: 'The session is closed' })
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

  @ApiOperation({
    summary: 'Send the email with the password reset code',
    description: 'Answers the same way whether the account exists or not.',
  })
  @ApiNoContentResponse({ description: 'The email is sent if the account exists' })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @Public()
  @RateLimit(RATE_LIMIT_CODES.rare)
  @Post('password-reset/request')
  @HttpCode(HttpStatus.NO_CONTENT)
  requestPasswordReset(@Body() dto: PasswordResetRequestValidatedDto): Promise<void> {
    return this.authService.requestPasswordReset(dto);
  }

  @ApiOperation({
    summary: 'Set a new password with the code from the email',
    description:
      'Closes every session of the user. The code works for 15 minutes and for 5 attempts, then a new one is needed.',
  })
  @ApiNoContentResponse({ description: 'The password is changed' })
  @ApiError(HttpStatus.BAD_REQUEST, ACCOUNT_CODE_INVALID_TEXT)
  @Public()
  @RateLimit(RATE_LIMIT_CODES.occasional)
  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  confirmPasswordReset(@Body() dto: PasswordResetConfirmValidatedDto): Promise<void> {
    return this.authService.confirmPasswordReset(dto);
  }

  @ApiOperation({
    summary: 'Change the password',
    description:
      'Closes every other session of the user. The session of the refresh token cookie stays open.',
  })
  @ApiProtected()
  @ApiNoContentResponse({ description: 'The password is changed' })
  @ApiError(HttpStatus.BAD_REQUEST, 'Current password is incorrect or the request body is invalid')
  @ApiError(HttpStatus.FORBIDDEN, 'This action is not available with an API token')
  @SessionOnly()
  @RateLimit()
  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: PasswordChangeValidatedDto,
    @Req() request: Request,
  ): Promise<void> {
    return this.authService.changePassword(user.sub, dto, this.extractRefreshToken(request));
  }

  private extractRefreshToken(request: Request): string | null {
    const refreshToken = request.cookies[REFRESH_COOKIE_NAME];

    return typeof refreshToken === 'string' ? refreshToken : null;
  }

  private sendSession(result: AuthResult, response: Response): AuthSessionDto {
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
