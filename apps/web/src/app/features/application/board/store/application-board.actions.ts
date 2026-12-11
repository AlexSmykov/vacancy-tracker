import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { ApplicationDto, ApplicationStatusChangeDto } from '@vacancy-tracker/core';

export const ApplicationBoardPageActions = createActionGroup({
  source: 'Application Board Page',
  events: {
    opened: emptyProps(),
    statusChangeRequested: props<{ id: string; change: ApplicationStatusChangeDto }>(),
  },
});

export const ApplicationBoardApiActions = createActionGroup({
  source: 'Application Board API',
  events: {
    loadSuccess: props<{ items: ApplicationDto[] }>(),
    loadFailure: emptyProps(),
    statusChangeSuccess: props<{ application: ApplicationDto }>(),
    statusChangeFailure: emptyProps(),
  },
});
