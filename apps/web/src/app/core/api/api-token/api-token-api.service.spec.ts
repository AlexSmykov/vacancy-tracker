import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { ApiTokenApiService } from './api-token-api.service';

const API_TOKEN_ID = 'api-token-id';

const apiToken: ApiTokenDto = {
  id: API_TOKEN_ID,
  name: 'Claude',
  lastUsedAt: null,
  createdAt: Date.UTC(2026, 11, 12, 10),
};

describe('ApiTokenApiService', () => {
  let service: ApiTokenApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ApiTokenApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('gets the list of tokens', async () => {
    const resultPromise = firstValueFrom(service.getList());

    const request = httpMock.expectOne('/api/api-token/list');
    expect(request.request.method).toBe('GET');
    request.flush([apiToken]);

    expect(await resultPromise).toEqual([apiToken]);
  });

  it('creates a token with the name in the body', async () => {
    const created: ApiTokenFirstDto = { ...apiToken, token: 'vt_token' };

    const resultPromise = firstValueFrom(service.create({ name: 'Claude' }));

    const request = httpMock.expectOne('/api/api-token');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Claude' });
    request.flush(created);

    expect(await resultPromise).toEqual(created);
  });

  it('deletes a token by id', async () => {
    const resultPromise = firstValueFrom(service.delete(API_TOKEN_ID), { defaultValue: undefined });

    const request = httpMock.expectOne(`/api/api-token/${API_TOKEN_ID}`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await resultPromise;
  });
});
