import { MailProviderError } from './mail.error';
import { isMailRejected } from './mail.utils';

describe('isMailRejected', () => {
  it.each([400, 409, 422])('is true when the provider refuses this mail: %i', (status) => {
    expect(isMailRejected(new MailProviderError(status, 'refused'))).toBe(true);
  });

  it.each([401, 403, 404, 429, 500, 503])(
    'is false when the provider refuses every mail or is broken: %i',
    (status) => {
      expect(isMailRejected(new MailProviderError(status, 'failed'))).toBe(false);
    },
  );

  it.each([
    ['a network error', new TypeError('fetch failed')],
    ['a timeout', new DOMException('The operation was aborted', 'TimeoutError')],
    ['an error that only looks like a refusal', Object.assign(new Error('400'), { status: 400 })],
    ['a plain object', { status: 422 }],
    ['a string', '422'],
    ['nothing', undefined],
  ])('is false for %s', (_, error) => {
    expect(isMailRejected(error)).toBe(false);
  });
});
