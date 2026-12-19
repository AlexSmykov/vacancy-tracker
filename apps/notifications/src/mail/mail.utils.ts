import { MAIL_REJECTED_STATUSES } from './mail.const';
import { MailProviderError } from './mail.error';

export function isMailRejected(error: unknown): error is MailProviderError {
  return error instanceof MailProviderError && MAIL_REJECTED_STATUSES.includes(error.status);
}
