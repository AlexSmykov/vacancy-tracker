import { HttpErrorResponse } from '@angular/common/http';
import { getHttpErrorMessage } from './http-error.utils';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

describe('getHttpErrorMessage', () => {
  it('returns the message sent by the backend', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { statusCode: 409, message: 'User with this email already exists' },
    });

    expect(getHttpErrorMessage(error)).toBe('User with this email already exists');
  });

  it('joins a list of validation messages', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { message: ['email must be an email', 'password is too short'] },
    });

    expect(getHttpErrorMessage(error)).toBe('email must be an email. password is too short');
  });

  it('reports an unavailable server when there is no response', () => {
    const error = new HttpErrorResponse({ status: 0 });

    expect(getHttpErrorMessage(error)).toBe('The server is unavailable. Please try again later.');
  });

  it('hides the details of server errors', () => {
    const error = new HttpErrorResponse({
      status: 500,
      error: { message: 'Internal server error' },
    });

    expect(getHttpErrorMessage(error)).toBe(FALLBACK_MESSAGE);
  });

  it('falls back when the body has no message', () => {
    expect(getHttpErrorMessage(new HttpErrorResponse({ status: 404, error: null }))).toBe(
      FALLBACK_MESSAGE,
    );
    expect(getHttpErrorMessage(new Error('boom'))).toBe(FALLBACK_MESSAGE);
  });
});
