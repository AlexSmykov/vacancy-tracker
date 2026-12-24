import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { HealthStatusType } from '@vacancy-tracker/core';
import { HealthApiService } from './health-api.service';

describe('HealthApiService', () => {
  let service: HealthApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(HealthApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('checking health endpoint', async () => {
    const response: HealthStatusType = {
      status: 'ok',
      database: 'ok',
      outbox: 'ok',
      services: [{ name: 'notifications', heartbeat: 'ok' }],
    };

    const resultPromise = firstValueFrom(service.getStatus());

    const request = httpMock.expectOne('/api/health');
    expect(request.request.method).toBe('GET');
    request.flush(response);

    expect(await resultPromise).toEqual(response);
  });
});
