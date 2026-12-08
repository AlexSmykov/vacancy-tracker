import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { CompanyDto, CompanyRequestDto, PageDto, Search } from '@vacancy-tracker/core';
import { CompanyApiService } from './company-api.service';

const company: CompanyDto = { id: 'company-id', name: 'Company', logoUrl: null };

describe('CompanyApiService', () => {
  let service: CompanyApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CompanyApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('searches companies with the search in the body', async () => {
    const search: Search = {
      pagination: { page: 1, pageSize: 20 },
      sorting: { sortBy: 'name', sortOrder: 'asc' },
      filters: [],
    };
    const response: PageDto<CompanyDto> = { items: [company], total: 1, page: 1, pageSize: 20 };

    const resultPromise = firstValueFrom(service.search(search));

    const request = httpMock.expectOne('/api/company/search');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(search);
    request.flush(response);

    expect(await resultPromise).toEqual(response);
  });

  it('creates the company', async () => {
    const body: CompanyRequestDto = { name: 'Company', logoUrl: null };

    const resultPromise = firstValueFrom(service.create(body));

    const request = httpMock.expectOne('/api/company');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush(company);

    expect(await resultPromise).toEqual(company);
  });
});
