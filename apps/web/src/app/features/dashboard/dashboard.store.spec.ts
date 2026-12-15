import { TestBed } from '@angular/core/testing';
import { DashboardDto, SearchFilter, SOURCE_CODES } from '@vacancy-tracker/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { DashboardApiService } from '../../core/api/dashboard/dashboard-api.service';
import { DashboardStore } from './dashboard.store';
import { DashboardPeriod } from './dashboard.type';
import { getTimeZone } from './dashboard.utils';

const timeZone = getTimeZone();

const december: DashboardPeriod = { start: new Date(2026, 11, 1), end: new Date(2026, 11, 15) };
const november: DashboardPeriod = { start: new Date(2026, 10, 1), end: new Date(2026, 10, 30) };

const decemberFilter: SearchFilter = {
  field: 'createdAt',
  type: 'range',
  from: new Date(2026, 11, 1).toISOString(),
  to: new Date(2026, 11, 15, 23, 59, 59, 999).toISOString(),
};

const dashboard: DashboardDto = {
  total: 10,
  statuses: [{ status: 'found', count: 10 }],
  funnel: { applied: 6, interview: 2, offer: 1 },
  sources: [{ sourceCode: SOURCE_CODES.linkedin, total: 10, applied: 6, interview: 2 }],
  rejectReasons: [],
  activity: [],
  waiting: [],
  waitingTotal: 0,
};

describe('DashboardStore', () => {
  const api = { search: vi.fn<(request: unknown) => Observable<DashboardDto>>() };

  function createStore() {
    TestBed.configureTestingModule({
      providers: [DashboardStore, { provide: DashboardApiService, useValue: api }],
    });

    const store = TestBed.inject(DashboardStore);
    TestBed.tick();

    return store;
  }

  beforeEach(() => {
    api.search.mockReset();
    api.search.mockReturnValue(of(dashboard));
  });

  it('loads the statistics for all time and every source when it is created', () => {
    const store = createStore();

    expect(api.search).toHaveBeenCalledTimes(1);
    expect(api.search).toHaveBeenCalledWith({ filters: [], timeZone });
    expect(store.dashboard()).toEqual(dashboard);
    expect(store.loading()).toBe(false);
    expect(store.failed()).toBe(false);
  });

  it('shows the loading state until the answer comes', () => {
    const answer = new Subject<DashboardDto>();
    api.search.mockReturnValue(answer);

    const store = createStore();

    expect(store.loading()).toBe(true);
    expect(store.dashboard()).toBeNull();

    answer.next(dashboard);

    expect(store.loading()).toBe(false);
    expect(store.dashboard()).toEqual(dashboard);
  });

  it('loads again when the period changes', () => {
    const store = createStore();

    store.setPeriod(december);
    TestBed.tick();

    expect(store.period()).toEqual(december);
    expect(api.search).toHaveBeenCalledTimes(2);
    expect(api.search).toHaveBeenLastCalledWith({ filters: [decemberFilter], timeZone });
  });

  it('adds a source on the first toggle and removes it on the second', () => {
    const store = createStore();

    store.toggleSource(SOURCE_CODES.linkedin);
    store.toggleSource(SOURCE_CODES.telegram);
    TestBed.tick();

    expect(store.sourceCodes()).toEqual([SOURCE_CODES.linkedin, SOURCE_CODES.telegram]);
    expect(api.search).toHaveBeenLastCalledWith({
      timeZone,
      filters: [
        {
          field: 'source.code',
          type: 'in',
          values: [SOURCE_CODES.linkedin, SOURCE_CODES.telegram],
        },
      ],
    });

    store.toggleSource(SOURCE_CODES.linkedin);
    TestBed.tick();

    expect(store.sourceCodes()).toEqual([SOURCE_CODES.telegram]);
  });

  it('makes one request for several changes made at once', () => {
    const store = createStore();

    store.setPeriod(november);
    store.toggleSource(SOURCE_CODES.linkedin);
    TestBed.tick();

    expect(api.search).toHaveBeenCalledTimes(2);
  });

  it('clears the chosen sources', () => {
    const store = createStore();

    store.toggleSource(SOURCE_CODES.linkedin);
    TestBed.tick();
    store.clearSources();
    TestBed.tick();

    expect(store.sourceCodes()).toEqual([]);
    expect(api.search).toHaveBeenLastCalledWith({ filters: [], timeZone });
  });

  it('drops the answer of an outdated request', () => {
    const first = new Subject<DashboardDto>();
    const second = new Subject<DashboardDto>();
    api.search.mockReturnValueOnce(first).mockReturnValueOnce(second);

    const store = createStore();
    store.setPeriod(december);
    TestBed.tick();

    first.next({ ...dashboard, total: 1 });
    expect(store.dashboard()).toBeNull();

    second.next({ ...dashboard, total: 2 });
    expect(store.dashboard()?.total).toBe(2);
  });

  it('marks the failure, keeps the previous statistics and still reacts to filters', () => {
    const store = createStore();
    api.search.mockReturnValueOnce(throwError(() => new Error('failed')));

    store.setPeriod(december);
    TestBed.tick();

    expect(store.failed()).toBe(true);
    expect(store.loading()).toBe(false);
    expect(store.dashboard()).toEqual(dashboard);

    store.setPeriod(november);
    TestBed.tick();

    expect(store.failed()).toBe(false);
    expect(api.search).toHaveBeenCalledTimes(3);
  });

  it('repeats the request with the same filters on reload', () => {
    const store = createStore();

    store.reload();

    expect(api.search).toHaveBeenCalledTimes(2);
    expect(api.search).toHaveBeenLastCalledWith({ filters: [], timeZone });
  });

  it('counts the shares of the funnel steps', () => {
    const store = createStore();

    expect(store.appliedPercent()).toBe(60);
    expect(store.interviewPercent()).toBe(33);
    expect(store.offerPercent()).toBe(50);
  });

  it('has no shares before the statistics are loaded', () => {
    api.search.mockReturnValue(new Subject<DashboardDto>());

    const store = createStore();

    expect(store.appliedPercent()).toBeNull();
    expect(store.interviewPercent()).toBeNull();
    expect(store.offerPercent()).toBeNull();
  });

  it('has no share for a step when the previous one is empty', () => {
    api.search.mockReturnValue(
      of({ ...dashboard, total: 4, funnel: { applied: 0, interview: 0, offer: 0 } }),
    );

    const store = createStore();

    expect(store.appliedPercent()).toBe(0);
    expect(store.interviewPercent()).toBeNull();
    expect(store.offerPercent()).toBeNull();
  });
});
