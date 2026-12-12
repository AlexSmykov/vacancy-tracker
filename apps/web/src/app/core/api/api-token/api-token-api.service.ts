import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiTokenCreateDto, ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class ApiTokenApiService {
  readonly #httpClient = inject(HttpClient);

  getList(): Observable<ApiTokenDto[]> {
    return this.#httpClient.get<ApiTokenDto[]>('/api/api-token/list');
  }

  create(dto: ApiTokenCreateDto): Observable<ApiTokenFirstDto> {
    return this.#httpClient.post<ApiTokenFirstDto>('/api/api-token', dto);
  }

  delete(id: string): Observable<void> {
    return this.#httpClient.delete<void>(`/api/api-token/${id}`);
  }
}
