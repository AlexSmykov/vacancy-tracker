import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HealthStatus } from '@vacancy-tracker/shared-types';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class HealthApiService {
  readonly #httpClient = inject(HttpClient);

  getStatus(): Observable<HealthStatus> {
    return this.#httpClient.get<HealthStatus>('/api/health');
  }
}
