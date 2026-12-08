import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApplicationDto, ApplicationRequestDto, PageDto, Search } from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class ApplicationApiService {
  readonly #httpClient = inject(HttpClient);

  search(body: Search): Observable<PageDto<ApplicationDto>> {
    return this.#httpClient.post<PageDto<ApplicationDto>>('/api/application/search', body);
  }

  get(id: string): Observable<ApplicationDto> {
    return this.#httpClient.get<ApplicationDto>(`/api/application/${id}`);
  }

  create(body: ApplicationRequestDto): Observable<ApplicationDto> {
    return this.#httpClient.post<ApplicationDto>('/api/application', body);
  }

  update(id: string, body: ApplicationRequestDto): Observable<ApplicationDto> {
    return this.#httpClient.put<ApplicationDto>(`/api/application/${id}`, body);
  }

  delete(id: string): Observable<void> {
    return this.#httpClient.delete<void>(`/api/application/${id}`);
  }
}
