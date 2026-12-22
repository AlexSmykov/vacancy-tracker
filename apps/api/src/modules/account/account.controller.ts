import { Body, Controller, HttpCode, HttpStatus, Post, Put } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUserDto } from '@vacancy-tracker/core';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { ApiError, ApiProtected } from '../../core/swagger/swagger.decorator';
import { CurrentUser, SessionOnly } from '../auth/auth.decorator';
import { AuthUserResponseDto } from '../auth/auth.dto';
import { AccessTokenPayload } from '../auth/auth.type';
import {
  ACCOUNT_CODE_INVALID_TEXT,
  ACCOUNT_EMAIL_NOT_VERIFIED_TEXT,
  ACCOUNT_EMAIL_VERIFIED_TEXT,
  ACCOUNT_MAIL_COOLDOWN_TEXT,
} from './account.const';
import {
  EmailVerificationConfirmValidatedDto,
  NotificationSettingsValidatedDto,
  ProfileValidatedDto,
} from './account.dto';
import { AccountService } from './account.service';
import { RATE_LIMIT_CODES } from '../../rate-limit/rate-limit.const';
import { RateLimit } from '../../rate-limit/rate-limit.decorator';

const INVALID_BODY_TEXT = 'The request body is invalid';
const API_TOKEN_TEXT = 'This action is not available with an API token';

@ApiTags(API_TAGS.account)
@SessionOnly()
@Controller('account')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @ApiOperation({ summary: 'Send the email with the confirmation code again' })
  @ApiProtected()
  @ApiNoContentResponse({ description: 'The email is on its way' })
  @ApiError(HttpStatus.FORBIDDEN, API_TOKEN_TEXT)
  @ApiError(HttpStatus.CONFLICT, ACCOUNT_EMAIL_VERIFIED_TEXT)
  @ApiError(HttpStatus.TOO_MANY_REQUESTS, ACCOUNT_MAIL_COOLDOWN_TEXT)
  @RateLimit(RATE_LIMIT_CODES.rare)
  @Post('email-verification/request')
  @HttpCode(HttpStatus.NO_CONTENT)
  requestEmailVerification(@CurrentUser() user: AccessTokenPayload): Promise<void> {
    return this.accountService.requestEmailVerification(user.sub);
  }

  @ApiOperation({ summary: 'Confirm the email with the code from the email' })
  @ApiProtected()
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, ACCOUNT_CODE_INVALID_TEXT)
  @ApiError(HttpStatus.FORBIDDEN, API_TOKEN_TEXT)
  @ApiError(HttpStatus.CONFLICT, ACCOUNT_EMAIL_VERIFIED_TEXT)
  @RateLimit(RATE_LIMIT_CODES.occasional)
  @Post('email-verification/confirm')
  @HttpCode(HttpStatus.OK)
  confirmEmailVerification(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: EmailVerificationConfirmValidatedDto,
  ): Promise<AuthUserDto> {
    return this.accountService.confirmEmailVerification(user.sub, dto);
  }

  @ApiOperation({ summary: 'Change the name of the user' })
  @ApiProtected()
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @ApiError(HttpStatus.FORBIDDEN, API_TOKEN_TEXT)
  @Put('profile')
  updateProfile(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: ProfileValidatedDto,
  ): Promise<AuthUserDto> {
    return this.accountService.updateProfile(user.sub, dto);
  }

  @ApiOperation({ summary: 'Turn email notifications on or off' })
  @ApiProtected()
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @ApiError(HttpStatus.FORBIDDEN, API_TOKEN_TEXT)
  @ApiError(HttpStatus.CONFLICT, ACCOUNT_EMAIL_NOT_VERIFIED_TEXT)
  @Put('notifications')
  updateNotifications(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: NotificationSettingsValidatedDto,
  ): Promise<AuthUserDto> {
    return this.accountService.updateNotifications(user.sub, dto);
  }
}
