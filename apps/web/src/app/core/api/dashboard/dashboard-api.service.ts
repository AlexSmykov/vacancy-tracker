import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DashboardDto, DashboardRequestDto } from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class DashboardApiService {
  readonly #httpClient = inject(HttpClient);

  search(dto: DashboardRequestDto): Observable<DashboardDto> {
    return this.#httpClient.post<DashboardDto>('/api/dashboard/search', dto);
  }
}
