import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of, switchMap, tap } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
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

export const notifyAfterApplicationStatusChanged = createEffect(
  (actions$ = inject(Actions), notificationService = inject(NotificationService)) =>
    actions$.pipe(
      ofType(ApplicationDetailsApiActions.statusChangeSuccess),
      tap(() => notificationService.showSuccess('Status changed')),
    ),
  { functional: true, dispatch: false },
);
