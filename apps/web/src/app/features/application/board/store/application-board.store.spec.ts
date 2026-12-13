import { TestBed } from '@angular/core/testing';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import {
  ApplicationDto,
  ApplicationStatusChangeDto,
  PageDto,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { of, Subject, throwError } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { ApplicationBoardPageActions } from './application-board.actions';
import * as applicationBoardEffects from './application-board.effects';
import { applicationBoardFeature } from './application-board.reducer';

const application: ApplicationDto = {
  id: 'application-1',
  position: 'Frontend Developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  company: { id: 'company-1', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.linkedin,
  createdAt: Date.UTC(2026, 11, 1, 10),
  updatedAt: Date.UTC(2026, 11, 1, 10),
  editedBy: { type: 'user', tokenName: null },
  rejectReasonCode: null,
  rejectComment: null,
};

const otherApplication: ApplicationDto = { ...application, id: 'application-2' };

const change: ApplicationStatusChangeDto = {
  status: 'applied',
  rejectReasonCode: null,
  comment: null,
};

function toPage(items: ApplicationDto[]): PageDto<ApplicationDto> {
  return { items, total: items.length, page: 1, pageSize: 10000 };
}

describe('application board store', () => {
  const applicationApiServiceMock = {
    search: vi.fn(),
    changeStatus: vi.fn(),
  };
  let store: Store;

  function getState() {
    return store.selectSignal(applicationBoardFeature.selectApplicationBoardState)();
  }

  function open(items: ApplicationDto[]): void {
    applicationApiServiceMock.search.mockReturnValue(of(toPage(items)));

    store.dispatch(ApplicationBoardPageActions.opened());
  }

  beforeEach(() => {
    Object.values(applicationApiServiceMock).forEach((method) => method.mockReset());

    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideEffects(),
        provideState(applicationBoardFeature),
        provideEffects(applicationBoardEffects),
        { provide: ApplicationApiService, useValue: applicationApiServiceMock },
      ],
    });

    store = TestBed.inject(Store);
  });

  describe('opening', () => {
    it('loads all applications at once, the recently updated first', () => {
      open([application, otherApplication]);

      expect(applicationApiServiceMock.search).toHaveBeenCalledWith({
        pagination: { page: 1, pageSize: 10000 },
        sorting: { sortBy: 'updatedAt', sortOrder: 'desc' },
        filters: [],
      });
      expect(getState()).toEqual({ items: [application, otherApplication], loading: false });
    });

    it('is loading until the applications arrive', () => {
      applicationApiServiceMock.search.mockReturnValue(new Subject());

      store.dispatch(ApplicationBoardPageActions.opened());

      expect(getState()).toEqual({ items: [], loading: true });
    });

    it('stops loading when the request fails', () => {
      applicationApiServiceMock.search.mockReturnValue(throwError(() => new Error('failed')));

      store.dispatch(ApplicationBoardPageActions.opened());

      expect(getState()).toEqual({ items: [], loading: false });
    });
  });

  describe('changing the status', () => {
    it('moves the application to the top with the new status before the server answers', () => {
      open([otherApplication, application]);
      applicationApiServiceMock.changeStatus.mockReturnValue(new Subject());

      store.dispatch(
        ApplicationBoardPageActions.statusChangeRequested({ id: 'application-1', change }),
      );

      expect(applicationApiServiceMock.changeStatus).toHaveBeenCalledWith('application-1', change);
      expect(getState().items).toEqual([{ ...application, status: 'applied' }, otherApplication]);
    });

    it('replaces the application with the answer of the server', () => {
      const saved: ApplicationDto = {
        ...application,
        status: 'applied',
        updatedAt: Date.UTC(2026, 11, 2, 10),
      };

      open([otherApplication, application]);
      applicationApiServiceMock.changeStatus.mockReturnValue(of(saved));

      store.dispatch(
        ApplicationBoardPageActions.statusChangeRequested({ id: 'application-1', change }),
      );

      expect(getState()).toEqual({ items: [saved, otherApplication], loading: false });
    });

    it('loads the board again when the server refuses the change', () => {
      open([application]);
      applicationApiServiceMock.changeStatus.mockReturnValue(
        throwError(() => new Error('conflict')),
      );
      applicationApiServiceMock.search.mockReturnValue(of(toPage([otherApplication])));

      store.dispatch(
        ApplicationBoardPageActions.statusChangeRequested({ id: 'application-1', change }),
      );

      expect(applicationApiServiceMock.search).toHaveBeenCalledTimes(2);
      expect(getState()).toEqual({ items: [otherApplication], loading: false });
    });

    it('sends the changes of two applications without waiting for each other', () => {
      open([application, otherApplication]);
      applicationApiServiceMock.changeStatus.mockReturnValue(new Subject());

      store.dispatch(
        ApplicationBoardPageActions.statusChangeRequested({ id: 'application-1', change }),
      );
      store.dispatch(
        ApplicationBoardPageActions.statusChangeRequested({ id: 'application-2', change }),
      );

      expect(applicationApiServiceMock.changeStatus).toHaveBeenCalledTimes(2);
    });

    it('ignores an application that is not on the board', () => {
      open([application]);
      applicationApiServiceMock.changeStatus.mockReturnValue(new Subject());

      store.dispatch(ApplicationBoardPageActions.statusChangeRequested({ id: 'unknown', change }));

      expect(getState().items).toEqual([application]);
    });
  });
});
