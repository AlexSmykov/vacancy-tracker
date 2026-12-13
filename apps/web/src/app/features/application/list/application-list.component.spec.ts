import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSortHarness } from '@angular/material/sort/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ApplicationDto, SOURCE_CODES } from '@vacancy-tracker/core';
import ApplicationListComponent from './application-list.component';
import { ApplicationListPageActions } from './store/application-list.actions';
import { applicationListFeature, ApplicationListState } from './store/application-list.reducer';

const application: ApplicationDto = {
  id: 'application-1',
  position: 'Frontend Developer',
  status: 'applied',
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

const state: ApplicationListState = {
  items: [application],
  total: 45,
  search: {
    pagination: { page: 1, pageSize: 20 },
    sorting: { sortBy: 'createdAt', sortOrder: 'desc' },
    filters: [],
  },
  loading: false,
};

describe('ApplicationListComponent', () => {
  let fixture: ComponentFixture<ApplicationListComponent>;
  let loader: HarnessLoader;
  let store: MockStore;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function setState(changes: Partial<ApplicationListState>): Promise<void> {
    store.setState({ [applicationListFeature.name]: { ...state, ...changes } });
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApplicationListComponent],
      providers: [
        provideRouter([]),
        provideMockStore({ initialState: { [applicationListFeature.name]: state } }),
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');

    fixture = TestBed.createComponent(ApplicationListComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);

    await fixture.whenStable();
  });

  it('asks for the list when the page opens', () => {
    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(ApplicationListPageActions.opened());
  });

  it('shows an application in a row', async () => {
    const table = await loader.getHarness(MatTableHarness);
    const [detailsLink, vacancyLink] = Array.from(
      getElement().querySelectorAll<HTMLAnchorElement>('td a'),
    );

    const [cells] = await table.getCellTextByIndex();

    expect(cells.slice(0, 5)).toEqual([
      'Frontend Developer',
      'Acme',
      'Applied',
      'LinkedIn',
      'Dec 1, 2026',
    ]);
    expect(detailsLink.getAttribute('href')).toBe('/application/application-1');
    expect(vacancyLink.href).toBe('https://example.com/vacancy');
    expect(vacancyLink.getAttribute('aria-label')).toBe('Open vacancy');
  });

  it('links to the form of a new application', () => {
    const links = Array.from(getElement().querySelectorAll('vt-page-header a'), (link) =>
      link.getAttribute('href'),
    );

    expect(links).toEqual(['/application/new']);
  });

  it('says that the list is empty', async () => {
    await setState({ items: [], total: 0 });

    expect(getElement().querySelector('.empty')?.textContent?.trim()).toBe('No applications yet');
  });

  it('shows the progress bar instead of the empty text while loading', async () => {
    await setState({ items: [], total: 0, loading: true });

    expect(getElement().querySelector('mat-progress-bar')).not.toBeNull();
    expect(getElement().querySelector('.empty')?.textContent?.trim()).toBe('');
  });

  it('shows the page and the sorting from the store', async () => {
    await setState({
      search: {
        pagination: { page: 2, pageSize: 20 },
        sorting: { sortBy: 'company.name', sortOrder: 'asc' },
        filters: [],
      },
    });

    const paginator = await loader.getHarness(MatPaginatorHarness);
    const sort = await loader.getHarness(MatSortHarness);
    const activeHeader = await sort.getActiveHeader();

    expect(await paginator.getRangeLabel()).toBe('21 – 40 of 45');
    expect(await activeHeader?.getLabel()).toBe('Company');
    expect(await activeHeader?.getSortDirection()).toBe('asc');
  });

  it('reports the next page', async () => {
    const paginator = await loader.getHarness(MatPaginatorHarness);

    await paginator.goToNextPage();

    expect(store.dispatch).toHaveBeenLastCalledWith(
      ApplicationListPageActions.paginationChanged({ pagination: { page: 2, pageSize: 20 } }),
    );
  });

  it('reports the new page size', () => {
    fixture.componentInstance.changePagination({ pageIndex: 0, pageSize: 50, length: 45 });

    expect(store.dispatch).toHaveBeenLastCalledWith(
      ApplicationListPageActions.paginationChanged({ pagination: { page: 1, pageSize: 50 } }),
    );
  });

  it('reports the new sorting', async () => {
    const sort = await loader.getHarness(MatSortHarness);
    const [header] = await sort.getSortHeaders({ label: 'Company' });

    await header.click();

    expect(store.dispatch).toHaveBeenLastCalledWith(
      ApplicationListPageActions.sortingChanged({
        sorting: { sortBy: 'company.name', sortOrder: 'asc' },
      }),
    );
  });
});
