import { Route } from '@angular/router';
import { provideState } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { loadApplicationList } from './list/store/application-list.effects';
import { applicationListFeature } from './list/store/application-list.reducer';
import { APPLICATION_ROUTE_ID, APPLICATION_ROUTE_PATHS } from './application.link';
import { applicationFormFeature } from './form/store/application-form.reducer';
import {
  createApplicationForm,
  deleteApplicationForm,
  loadApplicationForm,
  navigateAfterApplicationCreated,
  navigateAfterApplicationDeleted,
  updateApplicationForm,
} from './form/store/application-form.effects';

const applicationRoutes: Route[] = [
  {
    path: APPLICATION_ROUTE_PATHS.list,
    title: 'Applications · Vacancy Tracker',
    providers: [provideState(applicationListFeature), provideEffects({ loadApplicationList })],
    loadComponent: () => import('./list/application-list.component'),
  },
  {
    path: APPLICATION_ROUTE_PATHS.new,
    title: 'Applications · Vacancy Tracker',
    providers: [
      provideState(applicationFormFeature),
      provideEffects({
        createApplicationForm,
        applicationCreated: navigateAfterApplicationCreated,
      }),
    ],
    loadComponent: () => import('./form/application-form.component'),
  },
  {
    path: `:${APPLICATION_ROUTE_ID}`,
    providers: [
      provideState(applicationFormFeature),
      provideEffects({
        loadApplicationForm,
        updateApplicationForm,
        deleteApplicationForm,
        applicationDeleted: navigateAfterApplicationDeleted,
      }),
    ],
    loadComponent: () => import('./form/application-form.component'),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: APPLICATION_ROUTE_PATHS.list,
  },
];

export default applicationRoutes;
