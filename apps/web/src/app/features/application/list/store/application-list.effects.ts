import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, map, of, switchMap, withLatestFrom } from 'rxjs';
import { ApplicationListPageActions, ApplicationListApiActions } from './application-list.actions';
import { applicationListFeature } from './application-list.reducer';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';

export const loadApplicationList = createEffect(
  (
    actions$ = inject(Actions),
    store = inject(Store),
    applicationApiService = inject(ApplicationApiService),
  ) =>
    actions$.pipe(
      ofType(
        ApplicationListPageActions.opened,
        ApplicationListPageActions.paginationChanged,
        ApplicationListPageActions.sortingChanged,
      ),
      withLatestFrom(store.select(applicationListFeature.selectSearch)),
      switchMap(([, search]) =>
        applicationApiService.search(search).pipe(
          map((page) => ApplicationListApiActions.loadSuccess({ page })),
          catchError(() => of(ApplicationListApiActions.loadFailure())),
        ),
      ),
    ),
  { functional: true },
);
