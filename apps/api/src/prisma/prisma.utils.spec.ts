import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PRISMA_ERROR_CODES } from './prisma.const';
import { toHttpError } from './prisma.utils';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('Prisma error', { code, clientVersion: 'test' });

describe('toHttpError', () => {
  it('turns a missing record into 404 with the given message', () => {
    const error = toHttpError(prismaError(PRISMA_ERROR_CODES.notFound), {
      notFound: 'Application not found',
    });

    expect(error).toBeInstanceOf(NotFoundException);
    expect(error).toHaveProperty('message', 'Application not found');
  });

  it('turns a unique violation into 409 with the given message', () => {
    const error = toHttpError(prismaError(PRISMA_ERROR_CODES.unique), {
      unique: 'Company with this name already exists',
    });

    expect(error).toBeInstanceOf(ConflictException);
    expect(error).toHaveProperty('message', 'Company with this name already exists');
  });

  it('keeps the status when there is no message', () => {
    expect(toHttpError(prismaError(PRISMA_ERROR_CODES.notFound))).toBeInstanceOf(NotFoundException);
    expect(toHttpError(prismaError(PRISMA_ERROR_CODES.unique))).toBeInstanceOf(ConflictException);
  });

  it('returns other Prisma errors as they are', () => {
    const error = prismaError('P2003');

    expect(toHttpError(error, { notFound: 'Not found', unique: 'Exists' })).toBe(error);
  });

  it('returns other errors as they are', () => {
    const error = new Error('Connection lost');

    expect(toHttpError(error)).toBe(error);
  });
});
