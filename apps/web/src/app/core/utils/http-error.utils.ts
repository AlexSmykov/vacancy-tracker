import { HttpErrorResponse } from '@angular/common/http';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';
const OFFLINE_MESSAGE = 'The server is unavailable. Please try again later.';
const SERVER_ERROR_STATUS = 500;

export function getHttpErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return FALLBACK_MESSAGE;
  }

  if (error.status === 0) {
    return OFFLINE_MESSAGE;
  }

  if (error.status >= SERVER_ERROR_STATUS) {
    return FALLBACK_MESSAGE;
  }

  const message: unknown = (error.error as { message?: unknown } | null)?.message;

  if (typeof message === 'string' && message) {
    return message;
  }

  if (Array.isArray(message)) {
    const messages = message.filter((item): item is string => typeof item === 'string' && !!item);

    return messages.length ? messages.join('. ') : FALLBACK_MESSAGE;
  }

  return FALLBACK_MESSAGE;
}
