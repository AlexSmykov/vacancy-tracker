import { Body, Controller, HttpStatus, Put } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUserDto } from '@vacancy-tracker/core';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { ApiError, ApiProtected } from '../../core/swagger/swagger.decorator';
import { CurrentUser, SessionOnly } from '../auth/auth.decorator';
import { AuthUserResponseDto } from '../auth/auth.dto';
import { AccessTokenPayload } from '../auth/auth.type';
import { NotificationSettingsValidatedDto, ProfileValidatedDto } from './account.dto';
import { ACCOUNT_EMAIL_NOT_VERIFIED_TEXT } from './account.const';
import { AccountService } from './account.service';

const INVALID_BODY_TEXT = 'The request body is invalid';
const API_TOKEN_TEXT = 'This action is not available with an API token';

@ApiTags(API_TAGS.account)
@SessionOnly()
@Controller('account')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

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
