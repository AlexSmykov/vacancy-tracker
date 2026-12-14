import { Route } from '@angular/router';
import { provideState } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { loadApplicationList } from './list/store/application-list.effects';
import { applicationListFeature } from './list/store/application-list.reducer';
import {
  APPLICATION_EDIT_PATH,
  APPLICATION_ROUTE_ID,
  APPLICATION_ROUTE_PATHS,
} from './application.link';
import { applicationFormFeature } from './form/store/application-form.reducer';
import {
  createApplicationForm,
  loadApplicationForm,
  navigateAfterApplicationCreated,
  notifyAfterApplicationUpdated,
  updateApplicationForm,
} from './form/store/application-form.effects';
import {
  changeApplicationBoardStatus,
  loadApplicationBoard,
} from './board/store/application-board.effects';
import { applicationBoardFeature } from './board/store/application-board.reducer';
import {
  changeApplicationDetailsStatus,
  deleteApplicationDetails,
  leaveAfterApplicationDeleted,
  loadApplicationDetails,
  notifyAfterApplicationStatusChanged,
} from './details/store/application-details.effects';
import { applicationDetailsFeature } from './details/store/application-details.reducer';

const applicationRoutes: Route[] = [
  {
    path: APPLICATION_ROUTE_PATHS.list,
    title: 'Applications · Vacancy Tracker',
    providers: [provideState(applicationListFeature), provideEffects({ loadApplicationList })],
    loadComponent: () => import('./list/application-list.component'),
  },
  {
    path: APPLICATION_ROUTE_PATHS.board,
    title: 'Board · Vacancy Tracker',
    providers: [
      provideState(applicationBoardFeature),
      provideEffects({ loadApplicationBoard, changeApplicationBoardStatus }),
    ],
    loadComponent: () => import('./board/application-board.component'),
  },
  {
    path: APPLICATION_ROUTE_PATHS.new,
    title: 'New application · Vacancy Tracker',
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
    path: `:${APPLICATION_ROUTE_ID}/${APPLICATION_EDIT_PATH}`,
    title: 'Edit application · Vacancy Tracker',
    providers: [
      provideState(applicationFormFeature),
      provideEffects({
        loadApplicationForm,
        updateApplicationForm,
        applicationUpdated: notifyAfterApplicationUpdated,
      }),
    ],
    loadComponent: () => import('./form/application-form.component'),
  },
  {
    path: `:${APPLICATION_ROUTE_ID}`,
    title: 'Application · Vacancy Tracker',
    providers: [
      provideState(applicationDetailsFeature),
      provideEffects({
        loadApplicationDetails,
        changeApplicationDetailsStatus,
        deleteApplicationDetails,
        applicationStatusChanged: notifyAfterApplicationStatusChanged,
        applicationDeleted: leaveAfterApplicationDeleted,
      }),
    ],
    loadComponent: () => import('./details/application-details.component'),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: APPLICATION_ROUTE_PATHS.list,
  },
];

export default applicationRoutes;
