import { createFeature, createReducer, on } from '@ngrx/store';
import { ApplicationDto, DEFAULT_PAGE_SIZE, Search, START_PAGE } from '@vacancy-tracker/core';
import { ApplicationListPageActions, ApplicationListApiActions } from './application-list.actions';

export type ApplicationListState = {
  items: ApplicationDto[];
  total: number;
  search: Search;
  loading: boolean;
};

const initialState: ApplicationListState = {
  items: [],
  total: 0,
  search: {
    pagination: { page: START_PAGE, pageSize: DEFAULT_PAGE_SIZE },
    sorting: { sortBy: 'createdAt', sortOrder: 'desc' },
    filters: [],
  },
  loading: false,
};

export const applicationListFeature = createFeature({
  name: 'applicationList',
  reducer: createReducer(
    initialState,
    on(
      ApplicationListPageActions.opened,
      (state): ApplicationListState => ({ ...state, loading: true }),
    ),
    on(
      ApplicationListPageActions.paginationChanged,
      (state, { pagination }): ApplicationListState => ({
        ...state,
        search: {
          ...state.search,
          pagination,
        },
        loading: true,
      }),
    ),
    on(
      ApplicationListPageActions.sortingChanged,
      (state, { sorting }): ApplicationListState => ({
        ...state,
        search: {
          ...state.search,
          sorting,
          pagination: { ...state.search.pagination, page: START_PAGE },
        },
        loading: true,
      }),
    ),
    on(
      ApplicationListApiActions.loadSuccess,
      (state, { page }): ApplicationListState => ({
        ...state,
        items: page.items,
        total: page.total,
        loading: false,
      }),
    ),
    on(
      ApplicationListApiActions.loadFailure,
      (state): ApplicationListState => ({ ...state, loading: false }),
    ),
  ),
});
