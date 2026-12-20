import { createHash } from 'node:crypto';
import { UserCodeType } from '../../generated/prisma/client';
import { createAccountCode, hashAccountCode } from './account.utils';

describe('createAccountCode', () => {
  it('gives 6 digits and keeps the leading zeros', () => {
    const codes = Array.from({ length: 200 }, () => createAccountCode());

    expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
  });

  it('gives different codes', () => {
    const codes = new Set(Array.from({ length: 50 }, () => createAccountCode()));

    expect(codes.size).toBeGreaterThan(40);
  });
});

describe('hashAccountCode', () => {
  const type = UserCodeType.passwordReset;

  it('hashes the code together with the user and the purpose of the code', () => {
    expect(hashAccountCode('user-id', type, '042137')).toBe(
      createHash('sha256').update('user-id:passwordReset:042137').digest('hex'),
    );
  });

  it('gives different hashes to the same code of two users', () => {
    expect(hashAccountCode('first-user', type, '042137')).not.toBe(
      hashAccountCode('second-user', type, '042137'),
    );
  });

  it('gives different hashes to the same code of one user for two purposes', () => {
    expect(hashAccountCode('user-id', type, '042137')).not.toBe(
      hashAccountCode('user-id', UserCodeType.emailVerification, '042137'),
    );
  });
});
