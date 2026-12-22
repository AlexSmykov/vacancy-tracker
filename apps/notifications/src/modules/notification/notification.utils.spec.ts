import {
  APP_EVENT_TYPE_CODES,
  AppEventMessage,
  ApplicationEventMessage,
  EDITOR_TYPE_CODES,
  UserEventMessage,
} from '@vacancy-tracker/core';
import {
  parseAppEventMessage,
  toAccountMail,
  toDeadLetterMessage,
  toMail,
  toNotificationMail,
  toProcessedKey,
} from './notification.utils';

const PAYLOAD = {
  userId: 'user-id',
  userEmail: 'user@example.com',
  emailNotifications: true,
  applicationId: 'application-id',
  position: 'Frontend developer',
  companyName: 'Acme',
  editor: { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' },
};

const CREATED: ApplicationEventMessage = {
  id: 'event-id',
  type: APP_EVENT_TYPE_CODES.applicationCreated,
  payload: PAYLOAD,
  createdAt: 0,
};

const VERIFICATION: UserEventMessage = {
  id: 'verification-event-id',
  type: APP_EVENT_TYPE_CODES.userEmailVerificationRequested,
  payload: { userId: 'user-id', userEmail: 'user@example.com', code: '918204' },
  createdAt: 0,
};

const PASSWORD_RESET: UserEventMessage = {
  id: 'reset-event-id',
  type: APP_EVENT_TYPE_CODES.userPasswordResetRequested,
  payload: { userId: 'user-id', userEmail: 'user@example.com', code: '042137' },
  createdAt: 0,
};

const STATUS_CHANGED: ApplicationEventMessage = {
  id: 'other-event-id',
  type: APP_EVENT_TYPE_CODES.applicationStatusChanged,
  payload: { ...PAYLOAD, fromStatus: 'found', toStatus: 'applied' },
  createdAt: 0,
};

describe('parseAppEventMessage', () => {
  it('returns the event of a known type', () => {
    expect(parseAppEventMessage(JSON.stringify(CREATED))).toEqual(CREATED);
    expect(parseAppEventMessage(JSON.stringify(STATUS_CHANGED))).toEqual(STATUS_CHANGED);
    expect(parseAppEventMessage(JSON.stringify(VERIFICATION))).toEqual(VERIFICATION);
    expect(parseAppEventMessage(JSON.stringify(PASSWORD_RESET))).toEqual(PASSWORD_RESET);
  });

  it.each([
    ['broken JSON', '{broken'],
    ['an empty string', ''],
    ['null', 'null'],
    ['a number', '5'],
    ['an event of an unknown type', JSON.stringify({ ...CREATED, type: 'application.deleted' })],
    ['an event without an id', JSON.stringify({ ...CREATED, id: undefined })],
    ['an event without a payload', JSON.stringify({ ...CREATED, payload: undefined })],
    [
      'an event without the user email',
      JSON.stringify({ ...CREATED, payload: { ...PAYLOAD, userEmail: undefined } }),
    ],
    [
      'an event without the notifications flag',
      JSON.stringify({ ...CREATED, payload: { ...PAYLOAD, emailNotifications: undefined } }),
    ],
    [
      'an event without an editor',
      JSON.stringify({ ...CREATED, payload: { ...PAYLOAD, editor: undefined } }),
    ],
    [
      'a confirmation event without a code',
      JSON.stringify({ ...VERIFICATION, payload: { ...VERIFICATION.payload, code: undefined } }),
    ],
    [
      'an account event without the user email',
      JSON.stringify({ ...PASSWORD_RESET, payload: { userId: 'user-id', code: '042137' } }),
    ],
    [
      'a password reset event without a code',
      JSON.stringify({
        ...PASSWORD_RESET,
        payload: { ...PASSWORD_RESET.payload, code: undefined },
      }),
    ],
    [
      'an account event with a token instead of a code',
      JSON.stringify({
        ...VERIFICATION,
        payload: { userId: 'user-id', userEmail: 'user@example.com', token: 'token' },
      }),
    ],
    [
      'an application event with the payload of an account event',
      JSON.stringify({ ...CREATED, payload: VERIFICATION.payload }),
    ],
  ])('returns null for %s', (_, value) => {
    expect(parseAppEventMessage(value)).toBeNull();
  });
});

describe('toProcessedKey', () => {
  it('builds a key of the notifications service from the event id', () => {
    expect(toProcessedKey('event-id')).toBe('notifications:processed:event-id');
  });
});

describe('toDeadLetterMessage', () => {
  const message = { key: 'application-application-id', value: JSON.stringify(CREATED) };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(1797685496720);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps the key so the message stays with its application', () => {
    expect(toDeadLetterMessage(message, new Error('Rejected')).key).toBe(message.key);
  });

  it('keeps the original message untouched next to the reason and the time', () => {
    const deadLetter = JSON.parse(toDeadLetterMessage(message, new Error('Rejected')).value);

    expect(deadLetter).toEqual({
      reason: 'Rejected',
      failedAt: 1797685496720,
      message: message.value,
    });
  });

  it('describes a reason that is not an error', () => {
    const deadLetter = JSON.parse(toDeadLetterMessage(message, 'plain text').value);

    expect(deadLetter.reason).toBe('plain text');
  });
});

describe('toMail', () => {
  it('builds the notification for an action of an API token', () => {
    expect(toMail(CREATED)).toEqual(toNotificationMail(CREATED));
  });

  it('builds nothing for an action of the user', () => {
    const event: AppEventMessage = {
      ...CREATED,
      payload: { ...PAYLOAD, editor: { type: EDITOR_TYPE_CODES.user, tokenName: null } },
    };

    expect(toMail(event)).toBeNull();
  });

  it('builds nothing when notifications are turned off', () => {
    expect(toMail({ ...CREATED, payload: { ...PAYLOAD, emailNotifications: false } })).toBeNull();
  });

  it.each([
    ['the confirmation', VERIFICATION],
    ['the password reset', PASSWORD_RESET],
  ])('always builds %s mail, the notifications setting is not asked', (_, event) => {
    expect(toMail(event)).toEqual(toAccountMail(event));
  });
});

describe('toAccountMail', () => {
  const ORIGINAL_APP_URL = process.env.APP_URL;

  beforeEach(() => {
    process.env.APP_URL = 'https://tracker.example.com';
  });

  afterEach(() => {
    if (ORIGINAL_APP_URL === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = ORIGINAL_APP_URL;
    }
  });

  it('addresses the mail to the user and uses the event id as the idempotency key', () => {
    expect(toAccountMail(VERIFICATION)).toMatchObject({
      to: 'user@example.com',
      idempotencyKey: 'verification-event-id',
    });
  });

  it('puts the code and its lifetime into the confirmation mail', () => {
    const mail = toAccountMail(VERIFICATION);

    expect(mail.subject).toBe('Your Vacancy Tracker email confirmation code');
    expect(mail.text).toContain('\n\n918204\n\n');
    expect(mail.text).toContain('15 minutes ');
  });

  it('links the confirmation mail to the profile page without the code', () => {
    const mail = toAccountMail(VERIFICATION);

    expect(mail.text).toContain('https://tracker.example.com/profile\n');
    expect(mail.text.match(/918204/g)).toHaveLength(1);
  });

  it('puts the code and its lifetime into the password reset mail', () => {
    const mail = toAccountMail(PASSWORD_RESET);

    expect(mail.subject).toBe('Your Vacancy Tracker password reset code');
    expect(mail.text).toContain('\n\n042137\n\n');
    expect(mail.text).toContain('15 minutes ');
  });

  it('sends no link in the password reset mail', () => {
    expect(toAccountMail(PASSWORD_RESET).text).not.toContain('http');
  });

  it('keeps the code out of the subject', () => {
    expect(toAccountMail(VERIFICATION).subject).not.toContain('918204');
    expect(toAccountMail(PASSWORD_RESET).subject).not.toContain('042137');
  });

  it('uses the local address when the app url is not set', () => {
    delete process.env.APP_URL;

    expect(toAccountMail(VERIFICATION).text).toContain('http://localhost:4200/profile\n');
  });
});

describe('toNotificationMail', () => {
  const appUrl = process.env.APP_URL;

  beforeEach(() => {
    process.env.APP_URL = 'https://tracker.example.com';
  });

  afterEach(() => {
    if (appUrl === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = appUrl;
    }
  });

  it('addresses the mail to the user from the event', () => {
    expect(toNotificationMail(CREATED).to).toBe('user@example.com');
  });

  it('uses the event id as the idempotency key', () => {
    expect(toNotificationMail(CREATED).idempotencyKey).toBe('event-id');
  });

  it('describes a created application', () => {
    const mail = toNotificationMail(CREATED);

    expect(mail.subject).toBe('Claude added a new application: Frontend developer at Acme');
    expect(mail.text).toContain('"Claude" added a new application: Frontend developer at Acme.');
  });

  it('describes a status change', () => {
    const mail = toNotificationMail(STATUS_CHANGED);

    expect(mail.subject).toBe('Claude moved Frontend developer at Acme from "found" to "applied"');
  });

  it('links to the application page', () => {
    expect(toNotificationMail(CREATED).text).toContain(
      'https://tracker.example.com/application/application-id',
    );
  });

  it('uses the local address when the app url is not set', () => {
    delete process.env.APP_URL;

    expect(toNotificationMail(CREATED).text).toContain(
      'http://localhost:4200/application/application-id',
    );
  });

  it('uses a generic name when the token has no name', () => {
    const event: AppEventMessage = {
      ...CREATED,
      payload: { ...PAYLOAD, editor: { type: EDITOR_TYPE_CODES.apiToken, tokenName: null } },
    };

    expect(toNotificationMail(event).subject).toContain('API token added');
  });
});
