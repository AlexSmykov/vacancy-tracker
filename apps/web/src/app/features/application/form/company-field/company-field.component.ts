import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FieldTree } from '@angular/forms/signals';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput, MatInputModule } from '@angular/material/input';
import { CompanyDto } from '@vacancy-tracker/core';
import { catchError, debounceTime, distinctUntilChanged, finalize, map, of, switchMap } from 'rxjs';
import { CompanyApiService } from '../../../../core/api/company/company-api.service';
import { DEBOUNCE_TIME_MS } from '../../../../core/constants/time.const';
import { toCompanySearch } from './company-field.utils';

type CompanySearchResult = {
  query: string;
  companies: CompanyDto[];
};

@Component({
  selector: 'vt-company-field',
  templateUrl: './company-field.component.html',
  styleUrl: './company-field.component.scss',
  imports: [MatAutocompleteModule, MatFormFieldModule, MatInputModule],
})
export class CompanyFieldComponent {
  readonly #companyApiService = inject(CompanyApiService);
  readonly #destroyRef = inject(DestroyRef);

  readonly matInput = viewChild.required(MatInput);

  readonly field = input.required<FieldTree<CompanyDto | null>>();

  readonly query = linkedSignal<CompanyDto | null, string>({
    source: () => this.field()().value(),
    computation: (company, previous) => company?.name ?? previous?.value ?? '',
  });

  readonly creating = signal(false);

  readonly #searchResult = toSignal(
    toObservable(this.query).pipe(
      debounceTime(DEBOUNCE_TIME_MS),
      distinctUntilChanged(),
      switchMap((query) => this.#search(query)),
    ),
    { initialValue: { query: '', companies: [] } },
  );

  readonly companies = computed(() => {
    const chosen = this.field()().value();
    const { companies } = this.#searchResult();

    if (!chosen || companies.some((company) => company.id === chosen.id)) {
      return companies;
    }

    return [...companies, chosen];
  });

  readonly newCompanyName = computed(() => {
    const name = this.query().trim();
    const isSearched = this.#searchResult().query === this.query();
    const isKnown = this.companies().some((company) => company.name === name);

    return name !== '' && isSearched && !isKnown ? name : null;
  });

  readonly errorMessage = computed(() => this.field()().errors()[0]?.message ?? null);

  readonly errorStateMatcher: ErrorStateMatcher = {
    isErrorState: () => this.field()().touched() && this.field()().invalid(),
  };

  readonly getOptionText = (company: CompanyDto | null): string => company?.name ?? this.query();

  constructor() {
    effect(() => {
      this.field()().touched();
      this.field()().invalid();
      this.matInput().updateErrorState();
    });
  }

  changeQuery(query: string): void {
    this.query.set(query);

    if (this.field()().value()?.name !== query) {
      this.field()().value.set(null);
    }
  }

  markAsTouched(): void {
    this.field()().markAsTouched();
  }

  selectOption(event: MatAutocompleteSelectedEvent): void {
    const company = event.option.value as CompanyDto | null;

    if (company) {
      this.field()().value.set(company);
    } else {
      this.#create();
    }
  }

  #search(query: string) {
    return this.#companyApiService.search(toCompanySearch(query)).pipe(
      map((page): CompanySearchResult => ({ query, companies: page.items })),
      catchError(() => of<CompanySearchResult>({ query, companies: [] })),
    );
  }

  #create(): void {
    this.creating.set(true);

    this.#companyApiService
      .create({ name: this.query().trim(), logoUrl: null })
      .pipe(
        finalize(() => this.creating.set(false)),
        takeUntilDestroyed(this.#destroyRef),
      )
      .subscribe({
        next: (company) => this.field()().value.set(company),
        error: () => undefined,
      });
  }
}
