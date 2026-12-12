import { Route } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import {
  createApiToken,
  deleteApiToken,
  loadApiTokenList,
  notifyAfterApiTokenDeleted,
} from './list/store/api-token-list.effects';
import { apiTokenListFeature } from './list/store/api-token-list.reducer';

const apiTokenRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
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
    loadComponent: () => import('./list/api-token-list.component'),
  },
];

export default apiTokenRoutes;
