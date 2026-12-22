import {
  ACCOUNT_CODE_LIFETIME_MS,
  APP_EVENT_TYPE_CODES,
  AppEventMessage,
  ApplicationEventMessage,
  EDITOR_TYPE_CODES,
  MINUTE_MS,
  UserEventMessage,
} from '@vacancy-tracker/core';
import { KafkaMessage } from '../../kafka/kafka.type';
import { MailMessage } from '../../mail/mail.type';
import {
  NOTIFICATION_DEFAULT_APP_URL,
  NOTIFICATION_DEFAULT_TOKEN_NAME,
  NOTIFICATION_PROCESSED_KEY_PREFIX,
  NOTIFICATION_PROFILE_PATH,
} from './notification.const';

const APPLICATION_EVENT_TYPES: string[] = [
  APP_EVENT_TYPE_CODES.applicationCreated,
  APP_EVENT_TYPE_CODES.applicationStatusChanged,
];

const CODE_LIFETIME_MINUTES = ACCOUNT_CODE_LIFETIME_MS / MINUTE_MS;

const USER_EVENT_TYPES: string[] = [
  APP_EVENT_TYPE_CODES.userEmailVerificationRequested,
  APP_EVENT_TYPE_CODES.userPasswordResetRequested,
];

function getAppUrl(): string {
  return process.env.APP_URL ?? NOTIFICATION_DEFAULT_APP_URL;
}

function isUserEventMessage(event: AppEventMessage): event is UserEventMessage {
  return USER_EVENT_TYPES.includes(event.type);
}

export function parseAppEventMessage(value: string): AppEventMessage | null {
  try {
    const event = JSON.parse(value);

    if (typeof event?.id !== 'string' || typeof event.payload?.userEmail !== 'string') {
      return null;
    }

    if (APPLICATION_EVENT_TYPES.includes(event.type)) {
      return typeof event.payload.emailNotifications === 'boolean' &&
        typeof event.payload.editor?.type === 'string'
        ? event
        : null;
    }

    if (USER_EVENT_TYPES.includes(event.type)) {
      return typeof event.payload.code === 'string' ? event : null;
    }

    return null;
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

export function toMail(event: AppEventMessage): MailMessage | null {
  if (isUserEventMessage(event)) {
    return toAccountMail(event);
  }

  const { editor, emailNotifications } = event.payload;

  return editor.type === EDITOR_TYPE_CODES.apiToken && emailNotifications
    ? toNotificationMail(event)
    : null;
}

export function toAccountMail(event: UserEventMessage): MailMessage {
  const mail =
    event.type === APP_EVENT_TYPE_CODES.userEmailVerificationRequested
      ? toEmailVerificationContent(event.payload.code)
      : toPasswordResetContent(event.payload.code);

  return { to: event.payload.userEmail, ...mail, idempotencyKey: event.id };
}

function toEmailVerificationContent(code: string): Pick<MailMessage, 'subject' | 'text'> {
  const link = `${getAppUrl()}/${NOTIFICATION_PROFILE_PATH}`;

  return {
    subject: 'Your Vacancy Tracker email confirmation code',
    text: `Enter this code on the profile page to confirm your email address:\n\n${code}\n\nThe profile page: ${link}\n\nThe code works for ${CODE_LIFETIME_MINUTES} minutes and only once. If you did not ask for it, ignore this email.`,
  };
}

function toPasswordResetContent(code: string): Pick<MailMessage, 'subject' | 'text'> {
  return {
    subject: 'Your Vacancy Tracker password reset code',
    text: `Enter this code on the password reset page to set a new password:\n\n${code}\n\nThe code works for ${CODE_LIFETIME_MINUTES} minutes and only once. Do not share it with anyone. If you did not ask for it, ignore this email, your password stays the same.`,
  };
}

export function toNotificationMail(event: ApplicationEventMessage): MailMessage {
  const { applicationId, position, companyName, editor, userEmail } = event.payload;
  const tokenName = editor.tokenName ?? NOTIFICATION_DEFAULT_TOKEN_NAME;
  const link = `${getAppUrl()}/application/${applicationId}`;
  const title = `${position} at ${companyName}`;

  const action =
    event.type === APP_EVENT_TYPE_CODES.applicationCreated
      ? `added a new application: ${title}`
      : `moved ${title} from "${event.payload.fromStatus}" to "${event.payload.toStatus}"`;

  return {
    to: userEmail,
    subject: `${tokenName} ${action}`,
    text: `"${tokenName}" ${action}.\n\nOpen the application: ${link}`,
    idempotencyKey: event.id,
  };
}
