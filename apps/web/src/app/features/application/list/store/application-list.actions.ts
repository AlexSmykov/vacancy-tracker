import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { ApplicationDto, PageDto, Pagination, Sorting } from '@vacancy-tracker/core';

export const ApplicationListPageActions = createActionGroup({
  source: 'Application List Page',
  events: {
    opened: emptyProps(),
    paginationChanged: props<{ pagination: Pagination }>(),
    sortingChanged: props<{ sorting: Sorting }>(),
  },
});

export const ApplicationListApiActions = createActionGroup({
  source: 'Application List API',
  events: {
    loadSuccess: props<{ page: PageDto<ApplicationDto> }>(),
    loadFailure: emptyProps(),
  },
});
