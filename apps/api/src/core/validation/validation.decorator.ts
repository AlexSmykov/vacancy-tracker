import { applyDecorators } from '@nestjs/common';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@vacancy-tracker/shared-consts';
import { Transform, TransformFnParams, Type } from 'class-transformer';
import { IsEmail, IsInt, Length, ValidationArguments } from 'class-validator';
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

export const IsNumber = () => applyDecorators(Type(() => Number));

export const Integer = () => applyDecorators(IsNumber(), IsInt());
