import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthSessionDto, AuthUserDto } from '@vacancy-tracker/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';

export const ACCOUNT_PROFILE_TESTING_USER: AuthUserDto = {
  id: 'user-1',
  email: 'user@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  emailVerified: true,
  emailNotifications: false,
};

export async function signInForTesting(
  user: AuthUserDto = ACCOUNT_PROFILE_TESTING_USER,
): Promise<void> {
  const session: AuthSessionDto = { accessToken: 'token-1', user };
  const result = firstValueFrom(
    TestBed.inject(AuthService).login({ email: user.email, password: 'secret-password' }),
  );

  TestBed.inject(HttpTestingController).expectOne('/api/auth/login').flush(session);
  await result;
}
