import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { MAX_PAGE_SIZE, Search, START_PAGE } from '@vacancy-tracker/core';
import { catchError, map, mergeMap, of, switchMap } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import {
  ApplicationBoardApiActions,
  ApplicationBoardPageActions,
} from './application-board.actions';

const BOARD_SEARCH: Search = {
  pagination: { page: START_PAGE, pageSize: MAX_PAGE_SIZE },
  sorting: { sortBy: 'updatedAt', sortOrder: 'desc' },
  filters: [],
};

export const loadApplicationBoard = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationBoardPageActions.opened, ApplicationBoardApiActions.statusChangeFailure),
      switchMap(() =>
        applicationApiService.search(BOARD_SEARCH).pipe(
          map((page) => ApplicationBoardApiActions.loadSuccess({ items: page.items })),
          catchError(() => of(ApplicationBoardApiActions.loadFailure())),
        ),
      ),
    ),
  { functional: true },
);

export const changeApplicationBoardStatus = createEffect(
  (actions$ = inject(Actions), applicationApiService = inject(ApplicationApiService)) =>
    actions$.pipe(
      ofType(ApplicationBoardPageActions.statusChangeRequested),
      mergeMap(({ id, change }) =>
        applicationApiService.changeStatus(id, change).pipe(
          map((application) => ApplicationBoardApiActions.statusChangeSuccess({ application })),
          catchError(() => of(ApplicationBoardApiActions.statusChangeFailure())),
        ),
      ),
    ),
  { functional: true },
);
