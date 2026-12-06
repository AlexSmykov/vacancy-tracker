import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthResponseDto } from '@vacancy-tracker/shared-types';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import MainLayoutComponent from './main-layout.component';

const session: AuthResponseDto = {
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
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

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
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('opens the login page when the session ends', async () => {
    authService.clearSession();
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth/login');
  });

  it('signs out and opens the login page', async () => {
    getElement().querySelector('button')?.click();

    httpMock.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(authService.isAuthenticated()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth/login');
  });
});
