import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of, switchMap, tap } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { APPLICATION_ROUTE_PATHS, getApplicationRouteLink } from '../../application.link';
import {
  ApplicationDetailsApiActions,
  ApplicationDetailsPageActions,
} from './application-details.actions';

export const loadApplicationDetails = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(
        ApplicationDetailsPageActions.opened,
        ApplicationDetailsApiActions.statusChangeSuccess,
        ApplicationDetailsApiActions.statusChangeFailure,
      ),
      switchMap(({ id }) =>
        applicationApiService.get(id).pipe(
          map((application) => ApplicationDetailsApiActions.loadSuccess({ application })),
          catchError(() => of(ApplicationDetailsApiActions.loadFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const changeApplicationDetailsStatus = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationDetailsPageActions.statusChangeSubmitted),
      exhaustMap(({ id, change }) =>
        applicationApiService.changeStatus(id, change).pipe(
          map(() => ApplicationDetailsApiActions.statusChangeSuccess({ id })),
          catchError(() => of(ApplicationDetailsApiActions.statusChangeFailure({ id }))),
        ),
      ),
    ),
  { functional: true },
);

export const deleteApplicationDetails = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationDetailsPageActions.deleteConfirmed),
      exhaustMap(({ id }) =>
        applicationApiService.delete(id).pipe(
          map(() => ApplicationDetailsApiActions.deleteSuccess()),
          catchError(() => of(ApplicationDetailsApiActions.deleteFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const leaveAfterApplicationDeleted = createEffect(
  (
    actions$ = inject(Actions),
    router = inject(Router),
    notificationService = inject(NotificationService),
  ) =>
    actions$.pipe(
      ofType(ApplicationDetailsApiActions.deleteSuccess),
      tap(() => {
        notificationService.showSuccess('Application deleted');
        void router.navigate(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list));
      }),
    ),
  { functional: true, dispatch: false },
);

export const notifyAfterApplicationStatusChanged = createEffect(
  (actions$ = inject(Actions), notificationService = inject(NotificationService)) =>
    actions$.pipe(
      ofType(ApplicationDetailsApiActions.statusChangeSuccess),
      tap(() => notificationService.showSuccess('Status changed')),
    ),
  { functional: true, dispatch: false },
);
