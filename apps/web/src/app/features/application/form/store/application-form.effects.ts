import { Actions, createEffect, ofType } from '@ngrx/effects';
import { inject } from '@angular/core';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { catchError, exhaustMap, filter, map, of, switchMap, tap } from 'rxjs';
import { ApplicationFormActions, ApplicationFormApiActions } from './application-form.actions';
import { toApplicationRequestDto } from '../application-form.utils';
import { Router } from '@angular/router';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationDetailsRouteLink,
  getApplicationRouteLink,
} from '../../application.link';

export const loadApplicationForm = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationFormActions.opened),
      map(({ id }) => id),
      filter((id) => id !== null),
      switchMap((id) =>
        applicationApiService.get(id).pipe(
          map((application) => ApplicationFormApiActions.loaded({ application })),
          catchError(() => of(ApplicationFormApiActions.requestFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const createApplicationForm = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationFormActions.createClicked),
      exhaustMap(({ application }) =>
        applicationApiService.create(toApplicationRequestDto(application)).pipe(
          map((application) => ApplicationFormApiActions.created({ id: application.id })),
          catchError(() => of(ApplicationFormApiActions.requestFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const updateApplicationForm = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationFormActions.updateClicked),
      exhaustMap(({ application, id }) =>
        applicationApiService.update(id, toApplicationRequestDto(application)).pipe(
          map(() => ApplicationFormApiActions.updated()),
          catchError(() => of(ApplicationFormApiActions.requestFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const deleteApplicationForm = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationFormActions.deleteClicked),
      exhaustMap(({ id }) =>
        applicationApiService.delete(id).pipe(
          map(() => ApplicationFormApiActions.deleted()),
          catchError(() => of(ApplicationFormApiActions.requestFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const navigateAfterApplicationCreated = createEffect(
  (actions$ = inject(Actions), router = inject(Router)) =>
    actions$.pipe(
      ofType(ApplicationFormApiActions.created),
      tap(({ id }) => void router.navigate(getApplicationDetailsRouteLink(id))),
    ),
  { functional: true, dispatch: false },
);

export const navigateAfterApplicationDeleted = createEffect(
  (actions$ = inject(Actions), router = inject(Router)) =>
    actions$.pipe(
      ofType(ApplicationFormApiActions.deleted),
      tap(() => void router.navigate(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list))),
    ),
  { functional: true, dispatch: false },
);

export const notifyAfterApplicationUpdated = createEffect(
  (actions$ = inject(Actions), notificationService = inject(NotificationService)) =>
    actions$.pipe(
      ofType(ApplicationFormApiActions.updated),
      tap(() => notificationService.showSuccess('Application saved')),
    ),
  { functional: true, dispatch: false },
);
