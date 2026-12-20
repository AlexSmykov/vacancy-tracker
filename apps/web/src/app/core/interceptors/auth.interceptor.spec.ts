import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthSessionDto } from '@vacancy-tracker/core';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

const unauthorized = { status: 401, statusText: 'Unauthorized' };

function createSession(accessToken: string): AuthSessionDto {
  return {
    accessToken,
    user: {
      id: 'user-1',
      email: 'user@example.com',
      firstName: null,
      lastName: null,
      emailVerified: true,
      emailNotifications: false,
    },
  };
}

describe('authInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;

  async function signIn(accessToken: string): Promise<void> {
    const result = firstValueFrom(
      authService.login({ email: 'user@example.com', password: 'secret-password' }),
    );

    httpMock.expectOne('/api/auth/login').flush(createSession(accessToken));
    await result;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds the access token to api requests', async () => {
    await signIn('token-1');

    const result = firstValueFrom(httpClient.get('/api/application'));
    const request = httpMock.expectOne('/api/application');

    expect(request.request.headers.get('Authorization')).toBe('Bearer token-1');

    request.flush([]);
    await result;
  });

  it('sends api requests without the header when there is no session', async () => {
    const result = firstValueFrom(httpClient.get('/api/health'));
    const request = httpMock.expectOne('/api/health');

    expect(request.request.headers.has('Authorization')).toBe(false);

    request.flush({ status: 'ok' });
    await result;
  });

  it('does not add the token to auth endpoints and other origins', async () => {
    await signIn('token-1');

    const logout = firstValueFrom(httpClient.post('/api/auth/logout', null));
    const external = firstValueFrom(httpClient.get('https://example.com/data'));

    const logoutRequest = httpMock.expectOne('/api/auth/logout');
    const externalRequest = httpMock.expectOne('https://example.com/data');

    expect(logoutRequest.request.headers.has('Authorization')).toBe(false);
    expect(externalRequest.request.headers.has('Authorization')).toBe(false);

    logoutRequest.flush(null);
    externalRequest.flush({});
    await Promise.all([logout, external]);
  });

  it('adds the token to the password change, it is the only auth endpoint that needs it', async () => {
    await signIn('token-1');

    const result = firstValueFrom(httpClient.put('/api/auth/password', {}));
    const request = httpMock.expectOne('/api/auth/password');

    expect(request.request.headers.get('Authorization')).toBe('Bearer token-1');

    request.flush(null);
    await result;
  });

  it('refreshes the token and repeats the request after 401', async () => {
    await signIn('token-1');

    const result = firstValueFrom(httpClient.get('/api/application'));

    httpMock.expectOne('/api/application').flush(null, unauthorized);
    httpMock.expectOne('/api/auth/refresh').flush(createSession('token-2'));

    const retried = httpMock.expectOne('/api/application');

    expect(retried.request.headers.get('Authorization')).toBe('Bearer token-2');

    retried.flush(['application']);

    expect(await result).toEqual(['application']);
    expect(authService.accessToken()).toBe('token-2');
  });

  it('sends one refresh request when several requests fail with 401 at once', async () => {
    await signIn('token-1');

    const first = firstValueFrom(httpClient.get('/api/application'));
    const second = firstValueFrom(httpClient.get('/api/tags'));

    httpMock.expectOne('/api/application').flush(null, unauthorized);
    httpMock.expectOne('/api/tags').flush(null, unauthorized);
    httpMock.expectOne('/api/auth/refresh').flush(createSession('token-2'));

    const retriedFirst = httpMock.expectOne('/api/application');
    const retriedSecond = httpMock.expectOne('/api/tags');

    expect(retriedFirst.request.headers.get('Authorization')).toBe('Bearer token-2');
    expect(retriedSecond.request.headers.get('Authorization')).toBe('Bearer token-2');

    retriedFirst.flush(['application']);
    retriedSecond.flush(['tag']);

    expect(await first).toEqual(['application']);
    expect(await second).toEqual(['tag']);
  });

  it('repeats a late 401 with the already refreshed token without a second refresh', async () => {
    await signIn('token-1');

    const first = firstValueFrom(httpClient.get('/api/application'));
    const second = firstValueFrom(httpClient.get('/api/tags'));

    const pendingSecond = httpMock.expectOne('/api/tags');

    httpMock.expectOne('/api/application').flush(null, unauthorized);
    httpMock.expectOne('/api/auth/refresh').flush(createSession('token-2'));
    httpMock.expectOne('/api/application').flush(['application']);
    await first;

    pendingSecond.flush(null, unauthorized);

    const retriedSecond = httpMock.expectOne('/api/tags');

    expect(retriedSecond.request.headers.get('Authorization')).toBe('Bearer token-2');

    retriedSecond.flush(['tag']);

    expect(await second).toEqual(['tag']);
  });

  it('clears the session when refresh fails', async () => {
    await signIn('token-1');

    const result = firstValueFrom(httpClient.get('/api/application'));

    httpMock.expectOne('/api/application').flush(null, unauthorized);
    httpMock.expectOne('/api/auth/refresh').flush(null, unauthorized);

    await expect(result).rejects.toMatchObject({ status: 401, url: '/api/application' });
    expect(authService.isAuthenticated()).toBe(false);
  });

  it('does not refresh again when the repeated request also fails with 401', async () => {
    await signIn('token-1');

    const result = firstValueFrom(httpClient.get('/api/application'));

    httpMock.expectOne('/api/application').flush(null, unauthorized);
    httpMock.expectOne('/api/auth/refresh').flush(createSession('token-2'));
    httpMock.expectOne('/api/application').flush(null, unauthorized);

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(authService.isAuthenticated()).toBe(true);
  });

  it('passes other errors through without refreshing', async () => {
    await signIn('token-1');

    const result = firstValueFrom(httpClient.get('/api/application'));

    httpMock
      .expectOne('/api/application')
      .flush(null, { status: 500, statusText: 'Internal Server Error' });

    await expect(result).rejects.toMatchObject({ status: 500 });
  });
});
