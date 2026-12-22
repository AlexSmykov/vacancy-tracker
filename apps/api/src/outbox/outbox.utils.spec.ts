import { APP_EVENT_TYPE_CODES } from '@vacancy-tracker/core';
import { OutboxEvent } from '../generated/prisma/client';
import { toKafkaMessage } from './outbox.utils';

const CREATED_AT = new Date('2026-12-18T10:00:00.000Z');

const EVENT: OutboxEvent = {
  id: 'event-id',
  type: APP_EVENT_TYPE_CODES.applicationCreated,
  payload: {
    userId: 'user-id',
    applicationId: 'application-id',
    position: 'Frontend developer',
    companyName: 'Acme',
    editor: { type: 'user' },
  },
  createdAt: CREATED_AT,
  sentAt: null,
};

describe('toKafkaMessage', () => {
  it('builds the key from the application id', () => {
    expect(toKafkaMessage(EVENT).key).toBe('application-application-id');
  });

  it('gives the same key to different events of one application', () => {
    const statusChanged: OutboxEvent = {
      ...EVENT,
      id: 'other-event-id',
      type: APP_EVENT_TYPE_CODES.applicationStatusChanged,
    };

    expect(toKafkaMessage(statusChanged).key).toBe(toKafkaMessage(EVENT).key);
  });

  it('builds the key of an account event from the user id', () => {
    const linkRequested: OutboxEvent = {
      ...EVENT,
      type: APP_EVENT_TYPE_CODES.userPasswordResetRequested,
      payload: { userId: 'user-id', userEmail: 'user@example.com', code: '042137' },
    };

    expect(toKafkaMessage(linkRequested).key).toBe('user-user-id');
  });

  it('puts the event id, type, payload and creation time in milliseconds into the value', () => {
    expect(JSON.parse(toKafkaMessage(EVENT).value)).toEqual({
      id: 'event-id',
      type: APP_EVENT_TYPE_CODES.applicationCreated,
      payload: EVENT.payload,
      createdAt: CREATED_AT.getTime(),
    });
  });
});
