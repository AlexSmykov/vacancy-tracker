import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { ApiTokenCreateDto, ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';

export const ApiTokenListPageActions = createActionGroup({
  source: 'Api Token List Page',
  events: {
    opened: emptyProps(),
    createSubmitted: props<{ dto: ApiTokenCreateDto }>(),
    deleteConfirmed: props<{ id: string }>(),
    createdTokenClosed: emptyProps(),
  },
});

export const ApiTokenListApiActions = createActionGroup({
  source: 'Api Token List API',
  events: {
    loadSuccess: props<{ items: ApiTokenDto[] }>(),
    loadFailure: emptyProps(),
    createSuccess: props<{ createdToken: ApiTokenFirstDto }>(),
    createFailure: emptyProps(),
    deleteSuccess: props<{ id: string }>(),
    deleteFailure: emptyProps(),
  },
});
