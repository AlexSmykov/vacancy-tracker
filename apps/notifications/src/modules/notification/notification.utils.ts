import { APP_EVENT_TYPES, AppEventMessage } from '@vacancy-tracker/core';
import { KafkaMessage } from '../../kafka/kafka.type';
import { MailMessage } from '../../mail/mail.type';
import {
  NOTIFICATION_DEFAULT_APP_URL,
  NOTIFICATION_DEFAULT_TOKEN_NAME,
  NOTIFICATION_PROCESSED_KEY_PREFIX,
} from './notification.const';

const APP_EVENT_TYPE_VALUES: string[] = Object.values(APP_EVENT_TYPES);

export function parseAppEventMessage(value: string): AppEventMessage | null {
  try {
    const event = JSON.parse(value);

    if (
      typeof event?.id !== 'string' ||
      !APP_EVENT_TYPE_VALUES.includes(event.type) ||
      typeof event.payload?.userEmail !== 'string' ||
      typeof event.payload.emailNotifications !== 'boolean' ||
      typeof event.payload.editor?.type !== 'string'
    ) {
      return null;
    }

    return event;
  } catch {
    return null;
  }
}

export function toProcessedKey(eventId: string): string {
  return `${NOTIFICATION_PROCESSED_KEY_PREFIX}${eventId}`;
}

export function toDeadLetterMessage(message: KafkaMessage, error: unknown): KafkaMessage {
  return {
    key: message.key,
    value: JSON.stringify({
      reason: error instanceof Error ? error.message : String(error),
      failedAt: Date.now(),
      message: message.value,
    }),
  };
}

export function toNotificationMail(event: AppEventMessage): MailMessage {
  const { applicationId, position, companyName, editor, userEmail } = event.payload;
  const tokenName = editor.tokenName ?? NOTIFICATION_DEFAULT_TOKEN_NAME;
  const link = `${process.env.APP_URL ?? NOTIFICATION_DEFAULT_APP_URL}/application/${applicationId}`;
  const title = `${position} at ${companyName}`;

  const action =
    event.type === APP_EVENT_TYPES.applicationCreated
      ? `added a new application: ${title}`
      : `moved ${title} from "${event.payload.fromStatus}" to "${event.payload.toStatus}"`;

  return {
    to: userEmail,
    subject: `${tokenName} ${action}`,
    text: `"${tokenName}" ${action}.\n\nOpen the application: ${link}`,
    idempotencyKey: event.id,
  };
}
