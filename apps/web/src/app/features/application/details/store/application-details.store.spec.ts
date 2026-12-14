import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import {
  ApplicationFullDto,
  ApplicationStatusChangeDto,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { of, Subject, throwError } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApplicationDetailsPageActions } from './application-details.actions';
import * as applicationDetailsEffects from './application-details.effects';
import { applicationDetailsFeature } from './application-details.reducer';

const CREATED_AT = Date.UTC(2026, 11, 1, 10);

const application: ApplicationFullDto = {
  id: 'application-1',
  position: 'Frontend Developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  company: { id: 'company-1', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.linkedin,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  editedBy: { type: 'user', tokenName: null },
  rejectReasonCode: null,
  rejectComment: null,
  statusHistory: [
    {
      status: 'found',
      editedAt: CREATED_AT,
      editedBy: { type: 'user', tokenName: null },
      comment: null,
    },
  ],
};

const changedApplication: ApplicationFullDto = {
  ...application,
  status: 'applied',
  statusHistory: [
    ...application.statusHistory,
    {
      status: 'applied',
      editedAt: CREATED_AT + 1000,
      editedBy: { type: 'user', tokenName: null },
      comment: 'Sent CV',
    },
  ],
};

const otherApplication: ApplicationFullDto = { ...application, id: 'application-2' };

const change: ApplicationStatusChangeDto = {
  status: 'applied',
  rejectReasonCode: null,
  comment: 'Sent CV',
};

describe('application details store', () => {
  const applicationApiServiceMock = {
    get: vi.fn(),
    changeStatus: vi.fn(),
    delete: vi.fn(),
  };
  const notificationServiceMock = { showSuccess: vi.fn() };
  let store: Store;
  let router: Router;

  function getState() {
    return store.selectSignal(applicationDetailsFeature.selectApplicationDetailsState)();
  }

  function open(): void {
    applicationApiServiceMock.get.mockReturnValue(of(application));

    store.dispatch(ApplicationDetailsPageActions.opened({ id: 'application-1' }));
  }

  beforeEach(() => {
    Object.values(applicationApiServiceMock).forEach((method) => method.mockReset());
    notificationServiceMock.showSuccess.mockReset();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideStore(),
        provideEffects(),
        provideState(applicationDetailsFeature),
        provideEffects(applicationDetailsEffects),
        { provide: ApplicationApiService, useValue: applicationApiServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    });

    store = TestBed.inject(Store);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  describe('opening', () => {
    it('loads the application by its id', () => {
      open();

      expect(applicationApiServiceMock.get).toHaveBeenCalledWith('application-1');
      expect(getState()).toEqual({ application, loading: false });
    });

    it('is loading until the application arrives', () => {
      applicationApiServiceMock.get.mockReturnValue(new Subject());

      store.dispatch(ApplicationDetailsPageActions.opened({ id: 'application-1' }));

      expect(getState()).toEqual({ application: null, loading: true });
    });

    it('hides the previous application while another one is loading', () => {
      open();
      applicationApiServiceMock.get.mockReturnValue(new Subject());

      store.dispatch(ApplicationDetailsPageActions.opened({ id: 'application-2' }));

      expect(getState()).toEqual({ application: null, loading: true });
    });

    it('shows the application opened last when two loads overlap', () => {
      const slowApplication = new Subject<ApplicationFullDto>();

      applicationApiServiceMock.get
        .mockReturnValueOnce(slowApplication)
        .mockReturnValueOnce(of(otherApplication));

      store.dispatch(ApplicationDetailsPageActions.opened({ id: 'application-1' }));
      store.dispatch(ApplicationDetailsPageActions.opened({ id: 'application-2' }));
      slowApplication.next(application);

      expect(getState().application).toEqual(otherApplication);
    });

    it('stops loading when the application is not found', () => {
      applicationApiServiceMock.get.mockReturnValue(throwError(() => new Error('not found')));

      store.dispatch(ApplicationDetailsPageActions.opened({ id: 'application-1' }));

      expect(getState()).toEqual({ application: null, loading: false });
    });
  });

  describe('changing the status', () => {
    it('sends the change and loads the application again with the new history', () => {
      open();
      applicationApiServiceMock.changeStatus.mockReturnValue(of(changedApplication));
      applicationApiServiceMock.get.mockReturnValue(of(changedApplication));

      store.dispatch(
        ApplicationDetailsPageActions.statusChangeSubmitted({ id: 'application-1', change }),
      );

      expect(applicationApiServiceMock.changeStatus).toHaveBeenCalledWith('application-1', change);
      expect(applicationApiServiceMock.get).toHaveBeenCalledTimes(2);
      expect(getState()).toEqual({ application: changedApplication, loading: false });
      expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Status changed');
    });

    it('keeps showing the application while the change is being saved', () => {
      open();
      applicationApiServiceMock.changeStatus.mockReturnValue(new Subject());

      store.dispatch(
        ApplicationDetailsPageActions.statusChangeSubmitted({ id: 'application-1', change }),
      );

      expect(getState()).toEqual({ application, loading: true });
    });

    it('loads the application again without a success message when the server refuses', () => {
      open();
      applicationApiServiceMock.changeStatus.mockReturnValue(
        throwError(() => new Error('conflict')),
      );
      applicationApiServiceMock.get.mockReturnValue(of(changedApplication));

      store.dispatch(
        ApplicationDetailsPageActions.statusChangeSubmitted({ id: 'application-1', change }),
      );

      expect(getState()).toEqual({ application: changedApplication, loading: false });
      expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
    });

    it('does not send a second change while the first one is being saved', () => {
      open();
      applicationApiServiceMock.changeStatus.mockReturnValue(new Subject());

      store.dispatch(
        ApplicationDetailsPageActions.statusChangeSubmitted({ id: 'application-1', change }),
      );
      store.dispatch(
        ApplicationDetailsPageActions.statusChangeSubmitted({ id: 'application-1', change }),
      );

      expect(applicationApiServiceMock.changeStatus).toHaveBeenCalledTimes(1);
    });
  });

  describe('deleting', () => {
    it('deletes the application, says so and opens the list', () => {
      open();
      applicationApiServiceMock.delete.mockReturnValue(of(undefined));

      store.dispatch(ApplicationDetailsPageActions.deleteConfirmed({ id: 'application-1' }));

      expect(applicationApiServiceMock.delete).toHaveBeenCalledWith('application-1');
      expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Application deleted');
      expect(router.navigate).toHaveBeenCalledWith(['/', 'application', 'list']);
      expect(getState().loading).toBe(false);
    });

    it('is loading and keeps the application on the screen while it is being deleted', () => {
      open();
      applicationApiServiceMock.delete.mockReturnValue(new Subject());

      store.dispatch(ApplicationDetailsPageActions.deleteConfirmed({ id: 'application-1' }));

      expect(getState()).toEqual({ application, loading: true });
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('stays on the page without a success message when the deletion fails', () => {
      open();
      applicationApiServiceMock.delete.mockReturnValue(throwError(() => new Error('failure')));

      store.dispatch(ApplicationDetailsPageActions.deleteConfirmed({ id: 'application-1' }));

      expect(router.navigate).not.toHaveBeenCalled();
      expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
      expect(getState()).toEqual({ application, loading: false });
    });

    it('does not send a second deletion while the first one is in progress', () => {
      open();
      applicationApiServiceMock.delete.mockReturnValue(new Subject());

      store.dispatch(ApplicationDetailsPageActions.deleteConfirmed({ id: 'application-1' }));
      store.dispatch(ApplicationDetailsPageActions.deleteConfirmed({ id: 'application-1' }));

      expect(applicationApiServiceMock.delete).toHaveBeenCalledTimes(1);
    });
  });
});
