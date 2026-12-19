import { APP_EVENT_TYPES, AppEventMessage, EDITOR_TYPES } from '@vacancy-tracker/core';
import {
  parseAppEventMessage,
  toDeadLetterMessage,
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
  editor: { type: EDITOR_TYPES.apiToken, tokenName: 'Claude' },
};

const CREATED: AppEventMessage = {
  id: 'event-id',
  type: APP_EVENT_TYPES.applicationCreated,
  payload: PAYLOAD,
  createdAt: 0,
};

const STATUS_CHANGED: AppEventMessage = {
  id: 'other-event-id',
  type: APP_EVENT_TYPES.applicationStatusChanged,
  payload: { ...PAYLOAD, fromStatus: 'found', toStatus: 'applied' },
  createdAt: 0,
};

describe('parseAppEventMessage', () => {
  it('returns the event of a known type', () => {
    expect(parseAppEventMessage(JSON.stringify(CREATED))).toEqual(CREATED);
    expect(parseAppEventMessage(JSON.stringify(STATUS_CHANGED))).toEqual(STATUS_CHANGED);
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
      payload: { ...PAYLOAD, editor: { type: EDITOR_TYPES.apiToken, tokenName: null } },
    };

    expect(toNotificationMail(event).subject).toContain('API token added');
  });
});
