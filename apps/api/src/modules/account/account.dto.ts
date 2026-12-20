import { ApiProperty } from '@nestjs/swagger';
import {
  EmailVerificationConfirmRequestDto,
  NotificationSettingsRequestDto,
  ProfileRequestDto,
} from '@vacancy-tracker/core';
import { IsBoolean } from 'class-validator';
import { AccountCode, PersonName, Trim } from '../../core/validation/validation.decorator';

export class EmailVerificationConfirmValidatedDto implements EmailVerificationConfirmRequestDto {
  @AccountCode()
  code!: string;
}

export class ProfileValidatedDto implements ProfileRequestDto {
  @ApiProperty({ example: 'Alex' })
  @Trim()
  @PersonName()
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  @Trim()
  @PersonName()
  lastName!: string;
}

export class NotificationSettingsValidatedDto implements NotificationSettingsRequestDto {
  @ApiProperty({ description: 'Can be turned on only after the email is confirmed' })
  @IsBoolean()
  emailNotifications!: boolean;
}
