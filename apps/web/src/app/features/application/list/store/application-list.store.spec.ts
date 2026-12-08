import { TestBed } from '@angular/core/testing';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import { ApplicationDto, PageDto, Search } from '@vacancy-tracker/core';
import { of, Subject, throwError } from 'rxjs';
import { ApplicationApiService } from '../../../../core/api/application/application-api.service';
import { ApplicationListPageActions } from './application-list.actions';
import { loadApplicationList } from './application-list.effects';
import { applicationListFeature } from './application-list.reducer';

const application = { id: 'application-1', position: 'Frontend Developer' } as ApplicationDto;
const page: PageDto<ApplicationDto> = { items: [application], total: 45, page: 1, pageSize: 20 };

const initialSearch: Search = {
  pagination: { page: 1, pageSize: 20 },
  sorting: { sortBy: 'createdAt', sortOrder: 'desc' },
  filters: [],
};

describe('application list store', () => {
  const applicationApiServiceMock = { search: vi.fn() };
  let store: Store;

  function getState() {
    return store.selectSignal(applicationListFeature.selectApplicationListState)();
  }

  beforeEach(() => {
    applicationApiServiceMock.search.mockReset().mockReturnValue(of(page));

    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideEffects(),
        provideState(applicationListFeature),
        provideEffects({ loadApplicationList }),
        { provide: ApplicationApiService, useValue: applicationApiServiceMock },
      ],
    });

    store = TestBed.inject(Store);
  });

  it('loads the first page with the newest applications when the page opens', () => {
    store.dispatch(ApplicationListPageActions.opened());

    expect(applicationApiServiceMock.search).toHaveBeenCalledWith(initialSearch);
    expect(getState()).toEqual({
      items: [application],
      total: 45,
      search: initialSearch,
      loading: false,
    });
  });

  it('is loading until the server answers', () => {
    applicationApiServiceMock.search.mockReturnValue(new Subject());

    store.dispatch(ApplicationListPageActions.opened());

    expect(getState().loading).toBe(true);
  });

  it('requests the chosen page', () => {
    const pagination = { page: 3, pageSize: 50 };

    store.dispatch(ApplicationListPageActions.paginationChanged({ pagination }));

    expect(applicationApiServiceMock.search).toHaveBeenLastCalledWith({
      ...initialSearch,
      pagination,
    });
  });

  it('returns to the first page and keeps the page size when the sorting changes', () => {
    const sorting = { sortBy: 'position', sortOrder: 'asc' } as const;

    store.dispatch(
      ApplicationListPageActions.paginationChanged({ pagination: { page: 3, pageSize: 50 } }),
    );
    store.dispatch(ApplicationListPageActions.sortingChanged({ sorting }));

    expect(applicationApiServiceMock.search).toHaveBeenLastCalledWith({
      ...initialSearch,
      sorting,
      pagination: { page: 1, pageSize: 50 },
    });
  });

  it('shows the answer to the last request when requests overlap', () => {
    const slowPage = new Subject<PageDto<ApplicationDto>>();
    const lastPage: PageDto<ApplicationDto> = { items: [], total: 45, page: 2, pageSize: 20 };

    applicationApiServiceMock.search
      .mockReturnValueOnce(slowPage)
      .mockReturnValueOnce(of(lastPage));

    store.dispatch(ApplicationListPageActions.opened());
    store.dispatch(
      ApplicationListPageActions.paginationChanged({ pagination: { page: 2, pageSize: 20 } }),
    );
    slowPage.next(page);

    expect(getState().items).toEqual([]);
  });

  it('stops loading after a failure and loads again on the next request', () => {
    applicationApiServiceMock.search.mockReturnValue(throwError(() => new Error('failure')));

    store.dispatch(ApplicationListPageActions.opened());

    expect(getState().loading).toBe(false);
    expect(getState().items).toEqual([]);

    applicationApiServiceMock.search.mockReturnValue(of(page));
    store.dispatch(ApplicationListPageActions.opened());

    expect(getState().items).toEqual([application]);
  });
});
