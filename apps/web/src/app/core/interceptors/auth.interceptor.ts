import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, map, of, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const API_PREFIX = '/api/';
const AUTH_API_PREFIX = '/api/auth/';
const PASSWORD_API_URL = '/api/auth/password';

function withToken<T>(request: HttpRequest<T>, token: string | null): HttpRequest<T> {
  return token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
}

function isSessionRequest(url: string): boolean {
  return url.startsWith(AUTH_API_PREFIX) && url !== PASSWORD_API_URL;
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_PREFIX) || isSessionRequest(request.url)) {
    return next(request);
  }

  const authService = inject(AuthService);
  const sentToken = authService.accessToken();

  return next(withToken(request, sentToken)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      const currentToken = authService.accessToken();
      const freshToken$ =
        currentToken && currentToken !== sentToken
          ? of(currentToken)
          : authService.refresh().pipe(map((session) => session.accessToken));

      return freshToken$.pipe(
        catchError(() => {
          authService.clearSession();

          return throwError(() => error);
        }),
        switchMap((token) => next(withToken(request, token))),
      );
    }),
  );
};
