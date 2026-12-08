import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService } from '../../core/services/auth.service';

describe('auth guards', () => {
  let isAuthenticated: boolean;
  let router: Router;

  function runAuthGuard(url: string): unknown {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  function runGuestGuard(): unknown {
    return TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, { url: '/auth/login' } as RouterStateSnapshot),
    );
  }

  beforeEach(() => {
    isAuthenticated = false;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated: () => isAuthenticated } },
      ],
    });

    router = TestBed.inject(Router);
  });

  describe('authGuard', () => {
    it('lets a signed-in user through', () => {
      isAuthenticated = true;

      expect(runAuthGuard('/application/list')).toBe(true);
    });

    it('sends a guest to the login page and remembers the requested url', () => {
      const result = runAuthGuard('/application/list?page=2');

      expect(result).toBeInstanceOf(UrlTree);
      expect(router.serializeUrl(result as UrlTree)).toBe(
        '/auth/login?returnUrl=%2Fapplication%2Flist%3Fpage%3D2',
      );
    });

    it('does not add returnUrl for the home page', () => {
      const result = runAuthGuard('/');

      expect(router.serializeUrl(result as UrlTree)).toBe('/auth/login');
    });
  });

  describe('guestGuard', () => {
    it('lets a guest through', () => {
      expect(runGuestGuard()).toBe(true);
    });

    it('sends a signed-in user to the home page', () => {
      isAuthenticated = true;

      const result = runGuestGuard();

      expect(router.serializeUrl(result as UrlTree)).toBe('/');
    });
  });
});
