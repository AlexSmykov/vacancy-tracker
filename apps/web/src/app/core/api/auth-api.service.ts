import { inject, Service } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import {
  AuthResponseDto,
  LoginRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/shared-types';
import { Observable } from 'rxjs';
import { SKIP_ERROR_NOTIFICATION } from '../constants/http-context.const';

@Service({ autoProvided: true })
export class AuthApiService {
  readonly #httpClient = inject(HttpClient);

  register(body: RegisterRequestDto): Observable<AuthResponseDto> {
    return this.#httpClient.post<AuthResponseDto>('/api/auth/register', body);
  }

  login(body: LoginRequestDto): Observable<AuthResponseDto> {
    return this.#httpClient.post<AuthResponseDto>('/api/auth/login', body);
  }

  refresh(): Observable<AuthResponseDto> {
    return this.#httpClient.post<AuthResponseDto>('/api/auth/refresh', null, {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  logout(): Observable<void> {
    return this.#httpClient.post<void>('/api/auth/logout', null);
  }
}
