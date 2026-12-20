import { ACCOUNT_CODE_LENGTH } from '@vacancy-tracker/core';
import { randomInt } from 'node:crypto';
import { hashToken } from '../../core/hash/hash.utils';
import { UserCodeType } from '../../generated/prisma/client';

export function createAccountCode(): string {
  return randomInt(10 ** ACCOUNT_CODE_LENGTH)
    .toString()
    .padStart(ACCOUNT_CODE_LENGTH, '0');
}

export function hashAccountCode(userId: string, type: UserCodeType, code: string): string {
  return hashToken(`${userId}:${type}:${code}`);
}
