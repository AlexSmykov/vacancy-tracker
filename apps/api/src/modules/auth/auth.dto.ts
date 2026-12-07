import { LoginRequestDto, RegisterRequestDto } from '@vacancy-tracker/shared-types';
import { Length } from 'class-validator';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@vacancy-tracker/shared-consts';
import { Email, PersonName, Trim } from '../../core/validation/validation.decorator';

export class RegisterDto implements RegisterRequestDto {
  @Trim()
  @PersonName()
  firstName!: string;

  @Trim()
  @PersonName()
  lastName!: string;

  @Email()
  email!: string;

  @Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, {
    message: `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`,
  })
  password!: string;
}

export class LoginDto implements LoginRequestDto {
  @Email()
  email!: string;

  @Length(1, PASSWORD_MAX_LENGTH, { message: 'Enter a valid password' })
  password!: string;
}
