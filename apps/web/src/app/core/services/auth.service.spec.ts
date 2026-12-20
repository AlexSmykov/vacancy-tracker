import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthSessionDto } from '@vacancy-tracker/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';

const credentials = { email: 'user@example.com', password: 'secret-password' };
const registration = { firstName: 'Ada', lastName: 'Lovelace', ...credentials };

const session: AuthSessionDto = {
  accessToken: 'token-1',
  user: {
    id: 'user-1',
    email: 'user@example.com',
    firstName: null,
    lastName: null,
    emailVerified: false,
    emailNotifications: false,
  },
};

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  async function signIn(): Promise<void> {
    const result = firstValueFrom(service.login(credentials));

    httpMock.expectOne('/api/auth/login').flush(session);
    await result;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('starts without a session', () => {
    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken()).toBeNull();
    expect(service.user()).toBeNull();
  });

  it('stores the session after login', async () => {
    const result = firstValueFrom(service.login(credentials));
    const request = httpMock.expectOne('/api/auth/login');

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(credentials);

    request.flush(session);
    await result;

    expect(service.isAuthenticated()).toBe(true);
    expect(service.accessToken()).toBe('token-1');
    expect(service.user()).toEqual(session.user);
  });

  it('stores the session after registration', async () => {
    const result = firstValueFrom(service.register(registration));
    const request = httpMock.expectOne('/api/auth/register');

    expect(request.request.body).toEqual(registration);

    request.flush(session);
    await result;

    expect(service.isAuthenticated()).toBe(true);
  });

  it('replaces the user of the session and keeps the token', async () => {
    await signIn();

    const user = { ...session.user, firstName: 'Ada', emailVerified: true };

    service.setUser(user);

    expect(service.user()).toEqual(user);
    expect(service.accessToken()).toBe('token-1');
  });

  it('does not create a session from a user alone', () => {
    service.setUser(session.user);

    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
  });

  it('sends one refresh request for concurrent callers', async () => {
    const first = firstValueFrom(service.refresh());
    const second = firstValueFrom(service.refresh());

    httpMock.expectOne('/api/auth/refresh').flush(session);

    expect(await first).toEqual(session);
    expect(await second).toEqual(session);
    expect(service.accessToken()).toBe('token-1');
  });

  it('sends a new refresh request after the previous one has finished', async () => {
    const first = firstValueFrom(service.refresh());

    httpMock.expectOne('/api/auth/refresh').flush(session);
    await first;

    const second = firstValueFrom(service.refresh());

    httpMock.expectOne('/api/auth/refresh').flush({ ...session, accessToken: 'token-2' });
    await second;

    expect(service.accessToken()).toBe('token-2');
  });

  it('clears the session when refresh fails', async () => {
    await signIn();

    const result = firstValueFrom(service.refresh());

    httpMock
      .expectOne('/api/auth/refresh')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(service.isAuthenticated()).toBe(false);
  });

  it('restores the session on startup when the refresh cookie is valid', async () => {
    const result = firstValueFrom(service.restoreSession());

    httpMock.expectOne('/api/auth/refresh').flush(session);

    expect(await result).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('resolves startup without a session when refresh is rejected', async () => {
    const result = firstValueFrom(service.restoreSession());

    httpMock
      .expectOne('/api/auth/refresh')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(await result).toBe(false);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('clears the session on logout', async () => {
    await signIn();

    const result = firstValueFrom(service.logout(), { defaultValue: undefined });

    httpMock.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await result;

    expect(service.isAuthenticated()).toBe(false);
  });

  it('clears the session on logout even when the request fails', async () => {
    await signIn();

    const result = firstValueFrom(service.logout(), { defaultValue: undefined });

    httpMock.expectOne('/api/auth/logout').error(new ProgressEvent('error'));
    await result;

    expect(service.isAuthenticated()).toBe(false);
  });
});
