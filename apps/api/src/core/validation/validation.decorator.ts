import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  TEXT_MAX_LENGTH,
  TEXT_MIN_LENGTH,
} from '@vacancy-tracker/core';
import { ClassConstructor, Transform, TransformFnParams, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsObject,
  Length,
  ValidateNested,
  ValidationArguments,
} from 'class-validator';
import { toLabel } from './validation.utils';

export const Trim = () =>
  Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim() : value,
  );

export const Text = () =>
  applyDecorators(
    Trim(),
    Length(TEXT_MIN_LENGTH, TEXT_MAX_LENGTH, {
      message: ({ property }: ValidationArguments) =>
        `${toLabel(property)} must be between ${TEXT_MIN_LENGTH} and ${TEXT_MAX_LENGTH} characters`,
    }),
    ApiProperty({ minLength: TEXT_MIN_LENGTH, maxLength: TEXT_MAX_LENGTH }),
  );

export const PersonName = () =>
  applyDecorators(
    Length(NAME_MIN_LENGTH, NAME_MAX_LENGTH, {
      message: ({ property }: ValidationArguments) =>
        `${toLabel(property)} must be between ${NAME_MIN_LENGTH} and ${NAME_MAX_LENGTH} characters`,
    }),
    ApiProperty({ minLength: NAME_MIN_LENGTH, maxLength: NAME_MAX_LENGTH }),
  );

export const Email = () =>
  applyDecorators(
    Transform(({ value }: TransformFnParams): unknown =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    IsEmail({}, { message: 'Enter a valid email' }),
    ApiProperty({ format: 'email', example: 'alex@example.com' }),
  );

export const Nested = (type: () => ClassConstructor<object>) =>
  applyDecorators(IsObject(), ValidateNested(), Type(type), ApiProperty({ type: type() }));

export const CatalogCode = (catalog: Record<string, string>) =>
  applyDecorators(IsIn(Object.values(catalog)), ApiProperty({ enum: Object.values(catalog) }));
