import { Route } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { APP_ROUTE_PATHS } from './app.link';
import {
  createApiToken,
  deleteApiToken,
  loadApiTokenList,
  notifyAfterApiTokenDeleted,
} from './features/api-token/list/store/api-token-list.effects';
import { apiTokenListFeature } from './features/api-token/list/store/api-token-list.reducer';
import {
  changeApplicationBoardStatus,
  loadApplicationBoard,
} from './features/application/board/store/application-board.effects';
import { applicationBoardFeature } from './features/application/board/store/application-board.reducer';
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
        redirectTo: APP_ROUTE_PATHS.board,
      },
      {
        path: APP_ROUTE_PATHS.dashboard,
        title: 'Dashboard · Vacancy Tracker',
        loadComponent: () => import('./features/dashboard/dashboard.component'),
      },
      {
        path: APP_ROUTE_PATHS.application,
        loadChildren: () => import('./features/application/application.routes'),
      },
      {
        path: APP_ROUTE_PATHS.board,
        title: 'Board · Vacancy Tracker',
        providers: [
          provideState(applicationBoardFeature),
          provideEffects({ loadApplicationBoard, changeApplicationBoardStatus }),
        ],
        loadComponent: () => import('./features/application/board/application-board.component'),
      },
      {
        path: APP_ROUTE_PATHS.apiToken,
        title: 'API tokens · Vacancy Tracker',
        providers: [
          provideState(apiTokenListFeature),
          provideEffects({
            loadApiTokenList,
            createApiToken,
            deleteApiToken,
            apiTokenDeleted: notifyAfterApiTokenDeleted,
          }),
        ],
        loadComponent: () => import('./features/api-token/list/api-token-list.component'),
      },
      {
        path: APP_ROUTE_PATHS.profile,
        title: 'Profile · Vacancy Tracker',
        loadComponent: () => import('./features/account/profile/account-profile.component'),
      },
      {
        path: '**',
        title: 'Page not found · Vacancy Tracker',
        loadComponent: () => import('./components/not-found/not-found.component'),
      },
    ],
  },
];
