import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { APP_ROOT, getAppRouteLink } from '../../app.link';
import { AuthService } from '../../core/services/auth.service';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from './auth.link';

export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isAuthenticated()) {
    return true;
  }

  const queryParams = state.url === APP_ROOT ? {} : { returnUrl: state.url };

  return inject(Router).createUrlTree(getAuthRouteLink(AUTH_ROUTE_PATHS.login), { queryParams });
};

export const guestGuard: CanActivateFn = () => {
  if (inject(AuthService).isAuthenticated()) {
    return inject(Router).createUrlTree(getAppRouteLink());
  }

  return true;
};
