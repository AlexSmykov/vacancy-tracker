import { createFeature, createReducer, on } from '@ngrx/store';
import { ApplicationFullDto } from '@vacancy-tracker/core';
import {
  ApplicationDetailsApiActions,
  ApplicationDetailsPageActions,
} from './application-details.actions';

export type ApplicationDetailsState = {
  application: ApplicationFullDto | null;
  loading: boolean;
};

const initialState: ApplicationDetailsState = {
  application: null,
  loading: false,
};

export const applicationDetailsFeature = createFeature({
  name: 'applicationDetails',
  reducer: createReducer(
    initialState,
    on(
      ApplicationDetailsPageActions.opened,
      (state): ApplicationDetailsState => ({ ...state, application: null, loading: true }),
    ),
    on(
      ApplicationDetailsPageActions.statusChangeSubmitted,
      (state): ApplicationDetailsState => ({ ...state, loading: true }),
    ),
    on(
      ApplicationDetailsApiActions.loadSuccess,
      (state, { application }): ApplicationDetailsState => ({
        ...state,
        application,
        loading: false,
      }),
    ),
    on(
      ApplicationDetailsApiActions.loadFailure,
      (state): ApplicationDetailsState => ({ ...state, loading: false }),
    ),
  ),
});
