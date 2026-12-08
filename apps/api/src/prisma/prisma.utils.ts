import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PRISMA_ERROR_CODES } from './prisma.const';

export type PrismaErrorMessages = {
  notFound?: string;
  unique?: string;
};

export function isUniqueError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === PRISMA_ERROR_CODES.unique
  );
}

export function isNotFoundError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === PRISMA_ERROR_CODES.notFound
  );
}

export function toHttpError(error: unknown, messages: PrismaErrorMessages = {}): unknown {
  if (isNotFoundError(error)) {
    return new NotFoundException(messages.notFound);
  }

  if (isUniqueError(error)) {
    return new ConflictException(messages.unique);
  }

  return error;
}
