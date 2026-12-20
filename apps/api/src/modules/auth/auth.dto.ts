import {
  AuthSessionDto,
  AuthUserDto,
  LoginRequestDto,
  PASSWORD_MAX_LENGTH,
  PasswordChangeRequestDto,
  PasswordResetConfirmRequestDto,
  PasswordResetRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/core';
import { ApiProperty } from '@nestjs/swagger';
import { Length } from 'class-validator';
import {
  Email,
  NewPassword,
  AccountCode,
  PersonName,
  Trim,
} from '../../core/validation/validation.decorator';

const PASSWORD_EXAMPLE = 'correct-horse-battery';

export class RegisterValidatedDto implements RegisterRequestDto {
  @ApiProperty({ example: 'Alex' })
  @Trim()
  @PersonName()
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  @Trim()
  @PersonName()
  lastName!: string;

  @Email()
  email!: string;

  @NewPassword()
  password!: string;
}

export class LoginValidatedDto implements LoginRequestDto {
  @Email()
  email!: string;

  @ApiProperty({ maxLength: PASSWORD_MAX_LENGTH, example: PASSWORD_EXAMPLE })
  @Length(1, PASSWORD_MAX_LENGTH, { message: 'Enter a valid password' })
  password!: string;
}

export class PasswordResetRequestValidatedDto implements PasswordResetRequestDto {
  @Email()
  email!: string;
}

export class PasswordResetConfirmValidatedDto implements PasswordResetConfirmRequestDto {
  @Email()
  email!: string;

  @AccountCode()
  code!: string;

  @NewPassword()
  password!: string;
}

export class PasswordChangeValidatedDto implements PasswordChangeRequestDto {
  @ApiProperty({ maxLength: PASSWORD_MAX_LENGTH, example: PASSWORD_EXAMPLE })
  @Length(1, PASSWORD_MAX_LENGTH, { message: 'Enter the current password' })
  currentPassword!: string;

  @NewPassword()
  newPassword!: string;
}

export class AuthUserResponseDto implements AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email', example: 'alex@example.com' })
  email!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Alex' })
  firstName!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Doe' })
  lastName!: string | null;

  @ApiProperty({ description: 'The user entered the code from the confirmation email' })
  emailVerified!: boolean;

  @ApiProperty({ description: 'Emails about changes made with API tokens' })
  emailNotifications!: boolean;
}

export class AuthResponseDto implements AuthSessionDto {
  @ApiProperty({ description: 'JWT for the Authorization header, lives 15 minutes' })
  accessToken!: string;

  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;
}
