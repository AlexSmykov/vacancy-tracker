import { PasswordChangeRequestDto } from '@vacancy-tracker/core';

export type AccountProfilePasswordCardFormValue = PasswordChangeRequestDto & {
  passwordConfirmation: string;
};
