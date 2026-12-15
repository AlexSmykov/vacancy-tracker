import { Route } from '@angular/router';
import { APP_ROUTE_PATHS } from './app.link';
import { authGuard, guestGuard } from './features/auth/auth.guards';

export const appRoutes: Route[] = [
  {
    path: APP_ROUTE_PATHS.auth,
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
        pathMatch: 'full',
        redirectTo: APP_ROUTE_PATHS.dashboard,
      },
      {
        path: APP_ROUTE_PATHS.dashboard,
        loadChildren: () => import('./features/dashboard/dashboard.routes'),
      },
      {
        path: APP_ROUTE_PATHS.application,
        loadChildren: () => import('./features/application/application.routes'),
      },
      {
        path: APP_ROUTE_PATHS.apiToken,
        loadChildren: () => import('./features/api-token/api-token.routes'),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
