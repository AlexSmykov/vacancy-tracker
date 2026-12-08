import { createFeature, createReducer, on } from '@ngrx/store';
import { ApplicationFormActions, ApplicationFormApiActions } from './application-form.actions';
import { ApplicationForm } from '../application-form.type';

export type ApplicationFormState = {
  application: ApplicationForm | null;
  loading: boolean;
};

const initialState: ApplicationFormState = {
  application: null,
  loading: false,
};

export const applicationFormFeature = createFeature({
  name: 'applicationForm',
  reducer: createReducer(
    initialState,
    on(
      ApplicationFormActions.opened,
      (state, { id }): ApplicationFormState => ({
        ...state,
        application: null,
        loading: id !== null,
      }),
    ),
    on(
      ApplicationFormActions.createClicked,
      (state): ApplicationFormState => ({ ...state, loading: true }),
    ),
    on(
      ApplicationFormActions.updateClicked,
      (state): ApplicationFormState => ({
        ...state,
        loading: true,
      }),
    ),
    on(
      ApplicationFormActions.deleteClicked,
      (state): ApplicationFormState => ({
        ...state,
        loading: true,
      }),
    ),
    on(
      ApplicationFormApiActions.loaded,
      (state, { application }): ApplicationFormState => ({ ...state, application, loading: false }),
    ),
    on(
      ApplicationFormApiActions.created,
      (state): ApplicationFormState => ({ ...state, loading: false }),
    ),
    on(
      ApplicationFormApiActions.updated,
      (state): ApplicationFormState => ({ ...state, loading: false }),
    ),
    on(
      ApplicationFormApiActions.deleted,
      (state): ApplicationFormState => ({ ...state, loading: false }),
    ),
    on(
      ApplicationFormApiActions.requestFailure,
      (state): ApplicationFormState => ({ ...state, loading: false }),
    ),
  ),
});
