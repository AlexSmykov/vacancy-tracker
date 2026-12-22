import type { Request } from 'express';
import { hashToken } from '../core/hash/hash.utils';
import { RATE_LIMIT_CODES, RATE_LIMIT_SUBJECT_CODES } from './rate-limit.const';
import { getRateLimitKey, getRateLimitSubject } from './rate-limit.utils';

const createRequest = (request: object) => request as Request;

describe('getRateLimitSubject', () => {
  it('takes the address of the request', () => {
    expect(
      getRateLimitSubject(RATE_LIMIT_SUBJECT_CODES.ip, createRequest({ ip: '203.0.113.7' })),
    ).toBe('203.0.113.7');
  });

  it('hashes the email, so the same address in any case and with spaces gives one subject', () => {
    const request = createRequest({ body: { email: '  Alex@Example.com ' } });

    expect(getRateLimitSubject(RATE_LIMIT_SUBJECT_CODES.email, request)).toBe(
      hashToken('alex@example.com'),
    );
  });

  it.each([undefined, null, {}, { email: 42 }, { email: ['a@b.c'] }, { email: '   ' }])(
    'returns null for the body %j',
    (body) => {
      expect(
        getRateLimitSubject(RATE_LIMIT_SUBJECT_CODES.email, createRequest({ body })),
      ).toBeNull();
    },
  );
});

describe('getRateLimitKey', () => {
  it('builds the key from the code of the limit, the kind of the subject and the subject', () => {
    expect(
      getRateLimitKey(RATE_LIMIT_CODES.frequent, RATE_LIMIT_SUBJECT_CODES.ip, '203.0.113.7'),
    ).toBe('rate-limit:frequent:ip:203.0.113.7');
  });
});
