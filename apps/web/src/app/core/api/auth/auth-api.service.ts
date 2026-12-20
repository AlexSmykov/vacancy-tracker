import { inject, Service } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import {
  AuthSessionDto,
  LoginRequestDto,
  PasswordChangeRequestDto,
  PasswordResetConfirmRequestDto,
  PasswordResetRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_NOTIFICATION } from '../../constants/http-context.const';

@Service({ autoProvided: true })
export class AuthApiService {
  readonly #httpClient = inject(HttpClient);

  register(body: RegisterRequestDto): Observable<AuthSessionDto> {
    return this.#httpClient.post<AuthSessionDto>('/api/auth/register', body);
  }

  login(body: LoginRequestDto): Observable<AuthSessionDto> {
    return this.#httpClient.post<AuthSessionDto>('/api/auth/login', body);
  }

  refresh(): Observable<AuthSessionDto> {
    return this.#httpClient.post<AuthSessionDto>('/api/auth/refresh', null, {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  logout(): Observable<void> {
    return this.#httpClient.post<void>('/api/auth/logout', null);
  }

  requestPasswordReset(body: PasswordResetRequestDto): Observable<void> {
    return this.#httpClient.post<void>('/api/auth/password-reset/request', body);
  }

  confirmPasswordReset(body: PasswordResetConfirmRequestDto): Observable<void> {
    return this.#httpClient.post<void>('/api/auth/password-reset/confirm', body);
  }

  changePassword(body: PasswordChangeRequestDto): Observable<void> {
    return this.#httpClient.put<void>('/api/auth/password', body);
  }
}
