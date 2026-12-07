import { applyDecorators } from '@nestjs/common';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@vacancy-tracker/shared-consts';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsEmail, Length, ValidationArguments } from 'class-validator';
import { toLabel } from './validation.utils';

export const Trim = () =>
  Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim() : value,
  );

export const PersonName = () =>
  Length(NAME_MIN_LENGTH, NAME_MAX_LENGTH, {
    message: ({ property }: ValidationArguments) =>
      `${toLabel(property)} must be between ${NAME_MIN_LENGTH} and ${NAME_MAX_LENGTH} characters`,
  });

export const Email = () =>
  applyDecorators(
    Transform(({ value }: TransformFnParams): unknown =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    IsEmail({}, { message: 'Enter a valid email' }),
  );
