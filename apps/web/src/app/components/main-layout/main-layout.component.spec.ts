import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthSessionDto } from '@vacancy-tracker/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import MainLayoutComponent from './main-layout.component';

const session: AuthSessionDto = {
  accessToken: 'token-1',
  user: { id: 'user-1', email: 'user@example.com', firstName: null, lastName: null },
};

describe('MainLayoutComponent', () => {
  let fixture: ComponentFixture<MainLayoutComponent>;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const result = firstValueFrom(
      authService.login({ email: 'user@example.com', password: 'secret-password' }),
    );

    httpMock.expectOne('/api/auth/login').flush(session);
    await result;

    fixture = TestBed.createComponent(MainLayoutComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows the email of the signed-in user', () => {
    expect(getElement().querySelector('.user')?.textContent).toBe('user@example.com');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('shows the first letter of the email as the avatar', () => {
    expect(getElement().querySelector('.avatar')?.textContent).toBe('U');
  });

  it('links to the sections of the application', () => {
    const links = Array.from(getElement().querySelectorAll('.nav-link'), (link) => [
      link.querySelector('.nav-label')?.textContent,
      link.getAttribute('href'),
    ]);

    expect(links).toEqual([
      ['Dashboard', '/dashboard'],
      ['Applications', '/application/list'],
      ['Board', '/application/board'],
      ['API tokens', '/token'],
    ]);
  });

  it('marks the section of the opened page', async () => {
    await router.navigateByUrl('/application/board');
    await fixture.whenStable();

    const active = Array.from(
      getElement().querySelectorAll('.nav-link.active'),
      (link) => link.querySelector('.nav-label')?.textContent,
    );

    expect(active).toEqual(['Board']);
    expect(getElement().querySelector('.nav-link.active')?.getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('opens the login page when the session ends', async () => {
    authService.clearSession();
    await fixture.whenStable();

    expect(router.navigate).toHaveBeenCalledWith(['/', 'auth', 'login']);
  });

  it('signs out and opens the login page', async () => {
    getElement().querySelector('button')?.click();

    httpMock.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(authService.isAuthenticated()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/', 'auth', 'login']);
  });
});
