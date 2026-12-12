import { TestBed } from '@angular/core/testing';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { of, Subject, throwError } from 'rxjs';
import { ApiTokenApiService } from '../../../../core/api/api-token/api-token-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiTokenListPageActions } from './api-token-list.actions';
import {
  createApiToken,
  deleteApiToken,
  loadApiTokenList,
  notifyAfterApiTokenDeleted,
} from './api-token-list.effects';
import { apiTokenListFeature } from './api-token-list.reducer';

const apiToken: ApiTokenDto = {
  id: 'api-token-1',
  name: 'Claude',
  lastUsedAt: null,
  createdAt: Date.UTC(2026, 11, 12, 10),
};

const createdToken: ApiTokenFirstDto = {
  id: 'api-token-2',
  name: 'Import script',
  lastUsedAt: null,
  createdAt: Date.UTC(2026, 11, 12, 11),
  token: 'vt_token',
};

describe('api token list store', () => {
  const apiTokenApiServiceMock = { getList: vi.fn(), create: vi.fn(), delete: vi.fn() };
  const notificationServiceMock = { showSuccess: vi.fn() };
  let store: Store;

  function getState() {
    return store.selectSignal(apiTokenListFeature.selectApiTokenListState)();
  }

  beforeEach(() => {
    apiTokenApiServiceMock.getList.mockReset().mockReturnValue(of([apiToken]));
    apiTokenApiServiceMock.create.mockReset().mockReturnValue(of(createdToken));
    apiTokenApiServiceMock.delete.mockReset().mockReturnValue(of(undefined));
    notificationServiceMock.showSuccess.mockReset();

    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideEffects(),
        provideState(apiTokenListFeature),
        provideEffects({
          loadApiTokenList,
          createApiToken,
          deleteApiToken,
          notifyAfterApiTokenDeleted,
        }),
        { provide: ApiTokenApiService, useValue: apiTokenApiServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    });

    store = TestBed.inject(Store);
  });

  it('loads the tokens when the page opens', () => {
    store.dispatch(ApiTokenListPageActions.opened());

    expect(getState()).toEqual({ items: [apiToken], createdToken: null, loading: false });
  });

  it('is loading until the server answers', () => {
    apiTokenApiServiceMock.getList.mockReturnValue(new Subject());

    store.dispatch(ApiTokenListPageActions.opened());

    expect(getState().loading).toBe(true);
  });

  it('stops loading after a failure', () => {
    apiTokenApiServiceMock.getList.mockReturnValue(throwError(() => new Error('failure')));

    store.dispatch(ApiTokenListPageActions.opened());

    expect(getState()).toEqual({ items: [], createdToken: null, loading: false });
  });

  it('keeps the created token and reloads the list', () => {
    store.dispatch(ApiTokenListPageActions.opened());
    apiTokenApiServiceMock.getList.mockReturnValue(of([createdToken, apiToken]));

    store.dispatch(ApiTokenListPageActions.createSubmitted({ dto: { name: 'Import script' } }));

    expect(apiTokenApiServiceMock.create).toHaveBeenCalledWith({ name: 'Import script' });
    expect(apiTokenApiServiceMock.getList).toHaveBeenCalledTimes(2);
    expect(getState()).toEqual({
      items: [createdToken, apiToken],
      createdToken,
      loading: false,
    });
  });

  it('stops loading and shows no token when the creation fails', () => {
    apiTokenApiServiceMock.create.mockReturnValue(throwError(() => new Error('failure')));

    store.dispatch(ApiTokenListPageActions.createSubmitted({ dto: { name: 'Import script' } }));

    expect(getState()).toEqual({ items: [], createdToken: null, loading: false });
  });

  it('forgets the created token when it is closed', () => {
    store.dispatch(ApiTokenListPageActions.createSubmitted({ dto: { name: 'Import script' } }));

    store.dispatch(ApiTokenListPageActions.createdTokenClosed());

    expect(getState().createdToken).toBeNull();
  });

  it('forgets the created token when the page opens again', () => {
    store.dispatch(ApiTokenListPageActions.createSubmitted({ dto: { name: 'Import script' } }));

    store.dispatch(ApiTokenListPageActions.opened());

    expect(getState().createdToken).toBeNull();
  });

  it('deletes the token, reloads the list and tells about it', () => {
    store.dispatch(ApiTokenListPageActions.opened());
    apiTokenApiServiceMock.getList.mockReturnValue(of([]));

    store.dispatch(ApiTokenListPageActions.deleteConfirmed({ id: apiToken.id }));

    expect(apiTokenApiServiceMock.delete).toHaveBeenCalledWith(apiToken.id);
    expect(getState()).toEqual({ items: [], createdToken: null, loading: false });
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Token deleted');
  });

  it('hides the created token when that token is deleted', () => {
    store.dispatch(ApiTokenListPageActions.createSubmitted({ dto: { name: 'Import script' } }));

    store.dispatch(ApiTokenListPageActions.deleteConfirmed({ id: createdToken.id }));

    expect(getState().createdToken).toBeNull();
  });

  it('keeps the created token when another token is deleted', () => {
    store.dispatch(ApiTokenListPageActions.createSubmitted({ dto: { name: 'Import script' } }));

    store.dispatch(ApiTokenListPageActions.deleteConfirmed({ id: apiToken.id }));

    expect(getState().createdToken).toEqual(createdToken);
  });

  it('keeps the list and says nothing when the deletion fails', () => {
    apiTokenApiServiceMock.delete.mockReturnValue(throwError(() => new Error('failure')));
    store.dispatch(ApiTokenListPageActions.opened());

    store.dispatch(ApiTokenListPageActions.deleteConfirmed({ id: apiToken.id }));

    expect(getState()).toEqual({ items: [apiToken], createdToken: null, loading: false });
    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
  });
});
