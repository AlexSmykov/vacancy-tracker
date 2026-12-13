import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import { ApplicationDto, ApplicationRequestDto, SOURCE_CODES } from '@vacancy-tracker/core';
import { of, Subject, throwError } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApplicationForm } from '../application-form.type';
import { ApplicationFormActions } from './application-form.actions';
import * as applicationFormEffects from './application-form.effects';
import { applicationFormFeature } from './application-form.reducer';

const formValue: ApplicationForm = {
  position: 'Frontend Developer',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  company: { id: 'company-1', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.linkedin,
};

const request: ApplicationRequestDto = {
  position: 'Frontend Developer',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  companyId: 'company-1',
  sourceCode: SOURCE_CODES.linkedin,
};

const application: ApplicationDto = {
  ...formValue,
  id: 'application-1',
  status: 'found',
  createdAt: Date.UTC(2026, 11, 1, 10),
  updatedAt: Date.UTC(2026, 11, 1, 10),
  editedBy: { type: 'user', tokenName: null },
  rejectReasonCode: null,
  rejectComment: null,
};

const otherApplication: ApplicationDto = { ...application, id: 'application-2' };

describe('application form store', () => {
  const applicationApiServiceMock = {
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const notificationServiceMock = { showSuccess: vi.fn() };
  let store: Store;
  let router: Router;

  function getState() {
    return store.selectSignal(applicationFormFeature.selectApplicationFormState)();
  }

  beforeEach(() => {
    Object.values(applicationApiServiceMock).forEach((method) => method.mockReset());
    notificationServiceMock.showSuccess.mockReset();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideStore(),
        provideEffects(),
        provideState(applicationFormFeature),
        provideEffects(applicationFormEffects),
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
      applicationApiServiceMock.get.mockReturnValue(of(application));

      store.dispatch(ApplicationFormActions.opened({ id: 'application-1' }));

      expect(applicationApiServiceMock.get).toHaveBeenCalledWith('application-1');
      expect(getState()).toEqual({ application, loading: false });
    });

    it('is loading until the application arrives', () => {
      applicationApiServiceMock.get.mockReturnValue(new Subject());

      store.dispatch(ApplicationFormActions.opened({ id: 'application-1' }));

      expect(getState()).toEqual({ application: null, loading: true });
    });

    it('starts a new form empty after another application was open', () => {
      applicationApiServiceMock.get.mockReturnValue(of(application));

      store.dispatch(ApplicationFormActions.opened({ id: 'application-1' }));
      store.dispatch(ApplicationFormActions.opened({ id: null }));

      expect(applicationApiServiceMock.get).toHaveBeenCalledTimes(1);
      expect(getState()).toEqual({ application: null, loading: false });
    });

    it('shows the application opened last when two loads overlap', () => {
      const slowApplication = new Subject<ApplicationDto>();

      applicationApiServiceMock.get
        .mockReturnValueOnce(slowApplication)
        .mockReturnValueOnce(of(otherApplication));

      store.dispatch(ApplicationFormActions.opened({ id: 'application-1' }));
      store.dispatch(ApplicationFormActions.opened({ id: 'application-2' }));
      slowApplication.next(application);

      expect(getState().application).toEqual(otherApplication);
    });

    it('stops loading when the application is not found', () => {
      applicationApiServiceMock.get.mockReturnValue(throwError(() => new Error('not found')));

      store.dispatch(ApplicationFormActions.opened({ id: 'application-1' }));

      expect(getState()).toEqual({ application: null, loading: false });
    });
  });

  describe('creating', () => {
    it('sends the company id instead of the company and opens the created application', () => {
      applicationApiServiceMock.create.mockReturnValue(of(application));

      store.dispatch(ApplicationFormActions.createClicked({ application: formValue }));

      expect(applicationApiServiceMock.create).toHaveBeenCalledWith(request);
      expect(router.navigate).toHaveBeenCalledWith(['/', 'application', 'application-1']);
      expect(getState().loading).toBe(false);
    });

    it('ignores the second click while the first request is in flight', () => {
      applicationApiServiceMock.create.mockReturnValue(new Subject());

      store.dispatch(ApplicationFormActions.createClicked({ application: formValue }));
      store.dispatch(ApplicationFormActions.createClicked({ application: formValue }));

      expect(applicationApiServiceMock.create).toHaveBeenCalledTimes(1);
      expect(getState().loading).toBe(true);
    });

    it('stays on the page after a failure and accepts the next click', () => {
      applicationApiServiceMock.create.mockReturnValue(throwError(() => new Error('conflict')));

      store.dispatch(ApplicationFormActions.createClicked({ application: formValue }));

      expect(router.navigate).not.toHaveBeenCalled();
      expect(getState().loading).toBe(false);

      applicationApiServiceMock.create.mockReturnValue(of(application));
      store.dispatch(ApplicationFormActions.createClicked({ application: formValue }));

      expect(router.navigate).toHaveBeenCalledTimes(1);
    });
  });

  describe('updating', () => {
    it('saves the application, stays on the page and tells the user', () => {
      applicationApiServiceMock.update.mockReturnValue(of(application));

      store.dispatch(
        ApplicationFormActions.updateClicked({ id: 'application-1', application: formValue }),
      );

      expect(applicationApiServiceMock.update).toHaveBeenCalledWith('application-1', request);
      expect(applicationApiServiceMock.create).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Application saved');
      expect(getState().loading).toBe(false);
    });

    it('does not report success when the save fails', () => {
      applicationApiServiceMock.update.mockReturnValue(throwError(() => new Error('failure')));

      store.dispatch(
        ApplicationFormActions.updateClicked({ id: 'application-1', application: formValue }),
      );

      expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
      expect(getState().loading).toBe(false);
    });
  });

  describe('deleting', () => {
    it('deletes the application and opens the list', () => {
      applicationApiServiceMock.delete.mockReturnValue(of(undefined));

      store.dispatch(ApplicationFormActions.deleteClicked({ id: 'application-1' }));

      expect(applicationApiServiceMock.delete).toHaveBeenCalledWith('application-1');
      expect(router.navigate).toHaveBeenCalledWith(['/', 'application', 'list']);
    });

    it('stays on the page when the deletion fails', () => {
      applicationApiServiceMock.delete.mockReturnValue(throwError(() => new Error('failure')));

      store.dispatch(ApplicationFormActions.deleteClicked({ id: 'application-1' }));

      expect(router.navigate).not.toHaveBeenCalled();
      expect(getState().loading).toBe(false);
    });
  });
});
