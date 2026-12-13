import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import {
  ApplicationDto,
  ApplicationFullDto,
  ApplicationRequestDto,
  ApplicationStatusChangeDto,
  PageDto,
  Search,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { ApplicationApiService } from './application-api.service';

const APPLICATION_ID = 'application-id';
const CREATED_AT = Date.UTC(2026, 11, 8, 10);

const application: ApplicationDto = {
  id: APPLICATION_ID,
  position: 'Frontend developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  company: { id: 'company-id', name: 'Company', logoUrl: null },
  sourceCode: SOURCE_CODES.telegram,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  editedBy: { type: 'user', tokenName: null },
  rejectReasonCode: null,
  rejectComment: null,
};

const body: ApplicationRequestDto = {
  position: 'Frontend developer',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  companyId: 'company-id',
  sourceCode: SOURCE_CODES.telegram,
};

describe('ApplicationApiService', () => {
  let service: ApplicationApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ApplicationApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('searches applications with the search in the body', async () => {
    const search: Search = {
      pagination: { page: 1, pageSize: 20 },
      sorting: { sortBy: 'createdAt', sortOrder: 'desc' },
      filters: [],
    };
    const response: PageDto<ApplicationDto> = {
      items: [application],
      total: 1,
      page: 1,
      pageSize: 20,
    };

    const resultPromise = firstValueFrom(service.search(search));

    const request = httpMock.expectOne('/api/application/search');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(search);
    request.flush(response);

    expect(await resultPromise).toEqual(response);
  });

  it('gets the application by id with its status history', async () => {
    const fullApplication: ApplicationFullDto = {
      ...application,
      statusHistory: [
        {
          status: 'found',
          editedAt: CREATED_AT,
          editedBy: { type: 'user', tokenName: null },
          comment: null,
        },
      ],
    };

    const resultPromise = firstValueFrom(service.get(APPLICATION_ID));

    const request = httpMock.expectOne(`/api/application/${APPLICATION_ID}`);
    expect(request.request.method).toBe('GET');
    request.flush(fullApplication);

    expect(await resultPromise).toEqual(fullApplication);
  });

  it('creates the application', async () => {
    const resultPromise = firstValueFrom(service.create(body));

    const request = httpMock.expectOne('/api/application');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush(application);

    expect(await resultPromise).toEqual(application);
  });

  it('replaces the application by id', async () => {
    const resultPromise = firstValueFrom(service.update(APPLICATION_ID, body));

    const request = httpMock.expectOne(`/api/application/${APPLICATION_ID}`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(body);
    request.flush(application);

    expect(await resultPromise).toEqual(application);
  });

  it('changes the application status with a separate request', async () => {
    const statusChange: ApplicationStatusChangeDto = {
      status: 'applied',
      rejectReasonCode: null,
      comment: 'Sent CV',
    };

    const resultPromise = firstValueFrom(service.changeStatus(APPLICATION_ID, statusChange));

    const request = httpMock.expectOne(`/api/application/${APPLICATION_ID}/status-change`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(statusChange);
    request.flush(application);

    expect(await resultPromise).toEqual(application);
  });

  it('deletes the application by id', async () => {
    const resultPromise = firstValueFrom(service.delete(APPLICATION_ID));

    const request = httpMock.expectOne(`/api/application/${APPLICATION_ID}`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);

    await resultPromise;
  });
});
