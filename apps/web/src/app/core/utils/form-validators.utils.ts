import {
  email,
  maxLength,
  minLength,
  pattern,
  required,
  SchemaPath,
  validate,
} from '@angular/forms/signals';
import {
  ACCOUNT_CODE_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  TEXT_MAX_LENGTH,
} from '@vacancy-tracker/core';

const NOT_BLANK_PATTERN = /\S/;
const ACCOUNT_CODE_PATTERN = new RegExp(`^\\s*\\d{${ACCOUNT_CODE_LENGTH}}\\s*$`);
const URL_PATTERN = /^\s*https?:\/\/\S+\s*$/;

export function applyEmailValidators(path: SchemaPath<string>): void {
  required(path, { message: 'Email is required' });
  email(path, { message: 'Enter a valid email' });
}

export function applyNewPasswordValidators(path: SchemaPath<string>): void {
  required(path, { message: 'Password is required' });
  minLength(path, PASSWORD_MIN_LENGTH, {
    message: `Use at least ${PASSWORD_MIN_LENGTH} characters`,
  });
  maxLength(path, PASSWORD_MAX_LENGTH, {
    message: `Use at most ${PASSWORD_MAX_LENGTH} characters`,
  });
}

export function applyAccountCodeValidators(path: SchemaPath<string>): void {
  required(path, { message: 'Code is required' });
  pattern(path, ACCOUNT_CODE_PATTERN, {
    message: `Enter the ${ACCOUNT_CODE_LENGTH} digits from the email`,
  });
}

export function applyPersonNameValidators(path: SchemaPath<string>, label: string): void {
  required(path, { message: `${label} is required` });
  pattern(path, NOT_BLANK_PATTERN, { message: `${label} is required` });
  maxLength(path, NAME_MAX_LENGTH, { message: `Use at most ${NAME_MAX_LENGTH} characters` });
}

export function applySameValueValidators(
  path: SchemaPath<string>,
  otherPath: SchemaPath<string>,
  message: string,
): void {
  validate(path, ({ value, valueOf }) =>
    value() === valueOf(otherPath) ? undefined : { kind: 'sameValue', message },
  );
}

export function applyTextValidators(path: SchemaPath<string>, label: string): void {
  required(path, { message: `${label} is required` });
  pattern(path, NOT_BLANK_PATTERN, { message: `${label} is required` });
  applyTextLengthValidators(path);
}

export function applyTextLengthValidators(path: SchemaPath<string>): void {
  maxLength(path, TEXT_MAX_LENGTH, { message: `Use at most ${TEXT_MAX_LENGTH} characters` });
}

export function applyUrlValidators(path: SchemaPath<string>): void {
  pattern(path, URL_PATTERN, { message: 'Enter a link that starts with http:// or https://' });
  applyTextLengthValidators(path);
}
