import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ApplicationDto,
  ApplicationFullDto,
  ApplicationRequestDto,
  ApplicationStatusChangeDto,
  PageDto,
  Search,
} from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class ApplicationApiService {
  readonly #httpClient = inject(HttpClient);

  search(dto: Search): Observable<PageDto<ApplicationDto>> {
    return this.#httpClient.post<PageDto<ApplicationDto>>('/api/application/search', dto);
  }

  get(id: string): Observable<ApplicationFullDto> {
    return this.#httpClient.get<ApplicationFullDto>(`/api/application/${id}`);
  }

  create(dto: ApplicationRequestDto): Observable<ApplicationDto> {
    return this.#httpClient.post<ApplicationDto>('/api/application', dto);
  }

  update(id: string, dto: ApplicationRequestDto): Observable<ApplicationDto> {
    return this.#httpClient.put<ApplicationDto>(`/api/application/${id}`, dto);
  }

  changeStatus(id: string, dto: ApplicationStatusChangeDto): Observable<ApplicationDto> {
    return this.#httpClient.put<ApplicationDto>(`/api/application/${id}/status-change`, dto);
  }

  delete(id: string): Observable<void> {
    return this.#httpClient.delete<void>(`/api/application/${id}`);
  }
}
