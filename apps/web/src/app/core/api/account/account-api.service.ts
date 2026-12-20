import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  AuthUserDto,
  EmailVerificationConfirmRequestDto,
  NotificationSettingsRequestDto,
  ProfileRequestDto,
} from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class AccountApiService {
  readonly #httpClient = inject(HttpClient);

  requestEmailVerification(): Observable<void> {
    return this.#httpClient.post<void>('/api/account/email-verification/request', null);
  }

  confirmEmailVerification(body: EmailVerificationConfirmRequestDto): Observable<AuthUserDto> {
    return this.#httpClient.post<AuthUserDto>('/api/account/email-verification/confirm', body);
  }

  updateProfile(body: ProfileRequestDto): Observable<AuthUserDto> {
    return this.#httpClient.put<AuthUserDto>('/api/account/profile', body);
  }

  updateNotifications(body: NotificationSettingsRequestDto): Observable<AuthUserDto> {
    return this.#httpClient.put<AuthUserDto>('/api/account/notifications', body);
  }
}
