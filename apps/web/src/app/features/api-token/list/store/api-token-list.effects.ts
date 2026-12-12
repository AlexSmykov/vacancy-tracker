import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, mergeMap, of, switchMap, tap } from 'rxjs';
import { ApiTokenApiService } from '../../../../core/api/api-token/api-token-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiTokenListApiActions, ApiTokenListPageActions } from './api-token-list.actions';

export const loadApiTokenList = createEffect(
  (actions$ = inject(Actions), apiTokenApiService = inject(ApiTokenApiService)) =>
    actions$.pipe(
      ofType(
        ApiTokenListPageActions.opened,
        ApiTokenListApiActions.createSuccess,
        ApiTokenListApiActions.deleteSuccess,
      ),
      switchMap(() =>
        apiTokenApiService.getList().pipe(
          map((items) => ApiTokenListApiActions.loadSuccess({ items })),
          catchError(() => of(ApiTokenListApiActions.loadFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const createApiToken = createEffect(
  (actions$ = inject(Actions), apiTokenApiService = inject(ApiTokenApiService)) =>
    actions$.pipe(
      ofType(ApiTokenListPageActions.createSubmitted),
      exhaustMap(({ dto }) =>
        apiTokenApiService.create(dto).pipe(
          map((createdToken) => ApiTokenListApiActions.createSuccess({ createdToken })),
          catchError(() => of(ApiTokenListApiActions.createFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const deleteApiToken = createEffect(
  (actions$ = inject(Actions), apiTokenApiService = inject(ApiTokenApiService)) =>
    actions$.pipe(
      ofType(ApiTokenListPageActions.deleteConfirmed),
      mergeMap(({ id }) =>
        apiTokenApiService.delete(id).pipe(
          map(() => ApiTokenListApiActions.deleteSuccess({ id })),
          catchError(() => of(ApiTokenListApiActions.deleteFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const notifyAfterApiTokenDeleted = createEffect(
  (actions$ = inject(Actions), notificationService = inject(NotificationService)) =>
    actions$.pipe(
      ofType(ApiTokenListApiActions.deleteSuccess),
      tap(() => notificationService.showSuccess('Token deleted')),
    ),
  { functional: true, dispatch: false },
);
