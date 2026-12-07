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
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@vacancy-tracker/shared-consts';

const NOT_BLANK_PATTERN = /\S/;

export function applyEmailRules(path: SchemaPath<string>): void {
  required(path, { message: 'Email is required' });
  email(path, { message: 'Enter a valid email' });
}

export function applyNewPasswordRules(path: SchemaPath<string>): void {
  required(path, { message: 'Password is required' });
  minLength(path, PASSWORD_MIN_LENGTH, {
    message: `Use at least ${PASSWORD_MIN_LENGTH} characters`,
  });
  maxLength(path, PASSWORD_MAX_LENGTH, {
    message: `Use at most ${PASSWORD_MAX_LENGTH} characters`,
  });
}

export function applyPersonNameRules(path: SchemaPath<string>, label: string): void {
  required(path, { message: `${label} is required` });
  pattern(path, NOT_BLANK_PATTERN, { message: `${label} is required` });
  maxLength(path, NAME_MAX_LENGTH, { message: `Use at most ${NAME_MAX_LENGTH} characters` });
}

export function applySameValueRules(
  path: SchemaPath<string>,
  otherPath: SchemaPath<string>,
  message: string,
): void {
  validate(path, ({ value, valueOf }) =>
    value() === valueOf(otherPath) ? undefined : { kind: 'sameValue', message },
  );
}
