import { createFeature, createReducer, on } from '@ngrx/store';
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { ApiTokenListApiActions, ApiTokenListPageActions } from './api-token-list.actions';

export type ApiTokenListState = {
  items: ApiTokenDto[];
  createdToken: ApiTokenFirstDto | null;
  loading: boolean;
};

const initialState: ApiTokenListState = {
  items: [],
  createdToken: null,
  loading: false,
};

export const apiTokenListFeature = createFeature({
  name: 'apiTokenList',
  reducer: createReducer(
    initialState,
    on(
      ApiTokenListPageActions.opened,
      (state): ApiTokenListState => ({ ...state, createdToken: null, loading: true }),
    ),
    on(
      ApiTokenListPageActions.createSubmitted,
      ApiTokenListPageActions.deleteConfirmed,
      (state): ApiTokenListState => ({ ...state, loading: true }),
    ),
    on(
      ApiTokenListPageActions.createdTokenClosed,
      (state): ApiTokenListState => ({ ...state, createdToken: null }),
    ),
    on(
      ApiTokenListApiActions.loadSuccess,
      (state, { items }): ApiTokenListState => ({ ...state, items, loading: false }),
    ),
    on(
      ApiTokenListApiActions.createSuccess,
      (state, { createdToken }): ApiTokenListState => ({ ...state, createdToken }),
    ),
    on(
      ApiTokenListApiActions.deleteSuccess,
      (state, { id }): ApiTokenListState => ({
        ...state,
        createdToken: state.createdToken?.id === id ? null : state.createdToken,
      }),
    ),
    on(
      ApiTokenListApiActions.loadFailure,
      ApiTokenListApiActions.createFailure,
      ApiTokenListApiActions.deleteFailure,
      (state): ApiTokenListState => ({ ...state, loading: false }),
    ),
  ),
});
