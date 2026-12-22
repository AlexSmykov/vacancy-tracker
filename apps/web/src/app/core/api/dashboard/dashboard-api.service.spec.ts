import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import {
  DASHBOARD_FILTER_FIELD_CODES,
  DashboardDto,
  DashboardRequestDto,
  FILTER_TYPE_CODES,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { DashboardApiService } from './dashboard-api.service';

const SEARCH_URL = '/api/dashboard/search';

const dashboard: DashboardDto = {
  total: 1,
  statuses: [{ status: 'found', count: 1 }],
  funnel: { applied: 0, interview: 0, offer: 0 },
  sources: [{ sourceCode: SOURCE_CODES.linkedin, total: 1, applied: 0, interview: 0 }],
  rejectReasons: [],
  activity: [{ date: Date.UTC(2026, 11, 14), found: 1, applied: 0 }],
  waiting: [],
  waitingTotal: 0,
};

describe('DashboardApiService', () => {
  let service: DashboardApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(DashboardApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('sends the filters and gets the statistics', async () => {
    const dto: DashboardRequestDto = {
      timeZone: 'Europe/Berlin',
      filters: [
        {
          field: DASHBOARD_FILTER_FIELD_CODES.source,
          type: FILTER_TYPE_CODES.In,
          values: [SOURCE_CODES.linkedin],
        },
      ],
    };
    const resultPromise = firstValueFrom(service.search(dto));

    const request = httpMock.expectOne(SEARCH_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(dto);
    request.flush(dashboard);

    expect(await resultPromise).toEqual(dashboard);
  });
});
