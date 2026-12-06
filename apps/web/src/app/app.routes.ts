import { Route } from '@angular/router';
import { APP_PATH } from './app.link';
import { authGuard, guestGuard } from './features/auth/auth.guards';

export const appRoutes: Route[] = [
  {
    path: APP_PATH.auth,
    canActivate: [guestGuard],
    loadChildren: () => import('./features/auth/auth.routes'),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./components/main-layout/main-layout.component'),
    children: [
      {
        path: '',
        title: 'Vacancy Tracker',
        loadComponent: () => import('./features/health/health.component'),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
