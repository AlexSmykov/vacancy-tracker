import { inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CompanyDto, CompanyRequestDto, PageDto, Search } from '@vacancy-tracker/core';
import { Observable } from 'rxjs';

@Service({ autoProvided: true })
export class CompanyApiService {
  readonly #httpClient = inject(HttpClient);

  search(body: Search): Observable<PageDto<CompanyDto>> {
    return this.#httpClient.post<PageDto<CompanyDto>>('/api/company/search', body);
  }

  create(body: CompanyRequestDto): Observable<CompanyDto> {
    return this.#httpClient.post<CompanyDto>('/api/company', body);
  }
}
