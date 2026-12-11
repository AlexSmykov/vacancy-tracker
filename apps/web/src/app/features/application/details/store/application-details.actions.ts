import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { ApplicationFullDto, ApplicationStatusChangeDto } from '@vacancy-tracker/core';

export const ApplicationDetailsPageActions = createActionGroup({
  source: 'Application Details Page',
  events: {
    opened: props<{ id: string }>(),
    statusChangeSubmitted: props<{ id: string; change: ApplicationStatusChangeDto }>(),
  },
});

export const ApplicationDetailsApiActions = createActionGroup({
  source: 'Application Details API',
  events: {
    loadSuccess: props<{ application: ApplicationFullDto }>(),
    loadFailure: emptyProps(),
    statusChangeSuccess: props<{ id: string }>(),
    statusChangeFailure: props<{ id: string }>(),
  },
});
