import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { ApplicationDto } from '@vacancy-tracker/core';
import { ApplicationForm } from '../application-form.type';

export const ApplicationFormActions = createActionGroup({
  source: 'Application Form',
  events: {
    opened: props<{ id: string | null }>(),
    createClicked: props<{ application: ApplicationForm }>(),
    updateClicked: props<{ id: string; application: ApplicationForm }>(),
    deleteClicked: props<{ id: string }>(),
  },
});

export const ApplicationFormApiActions = createActionGroup({
  source: 'Application Form API',
  events: {
    loaded: props<{ application: ApplicationDto }>(),
    created: props<{ id: string }>(),
    updated: emptyProps(),
    deleted: emptyProps(),
    requestFailure: emptyProps(),
  },
});
