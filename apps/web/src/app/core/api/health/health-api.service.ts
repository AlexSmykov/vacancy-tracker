import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HealthStatusType } from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class HealthApiService {
  readonly #httpClient = inject(HttpClient);

  getStatus(): Observable<HealthStatusType> {
    return this.#httpClient.get<HealthStatusType>('/api/health');
  }
}
