import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  AuthUserDto,
  NotificationSettingsRequestDto,
  ProfileRequestDto,
} from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class AccountApiService {
  readonly #httpClient = inject(HttpClient);

  updateProfile(body: ProfileRequestDto): Observable<AuthUserDto> {
    return this.#httpClient.put<AuthUserDto>('/api/account/profile', body);
  }

  updateNotifications(body: NotificationSettingsRequestDto): Observable<AuthUserDto> {
    return this.#httpClient.put<AuthUserDto>('/api/account/notifications', body);
  }
}
