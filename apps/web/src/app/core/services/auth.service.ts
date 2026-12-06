import { computed, inject, Service, signal } from '@angular/core';
import {
  AuthResponseDto,
  LoginRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/shared-types';
import { catchError, map, Observable, of, share, tap } from 'rxjs';
import { AuthApiService } from '../api/auth-api.service';

@Service({ autoProvided: true })
export class AuthService {
  readonly #authApi = inject(AuthApiService);
  readonly #session = signal<AuthResponseDto | null>(null);

  readonly #refresh$ = this.#authApi.refresh().pipe(
    tap({
      next: (session) => this.#session.set(session),
      error: () => this.#session.set(null),
    }),
    share(),
  );

  readonly user = computed(() => this.#session()?.user ?? null);
  readonly accessToken = computed(() => this.#session()?.accessToken ?? null);
  readonly isAuthenticated = computed(() => this.#session() !== null);

  login(credentials: LoginRequestDto): Observable<AuthResponseDto> {
    return this.#authApi.login(credentials).pipe(tap((session) => this.#session.set(session)));
  }

  register(credentials: RegisterRequestDto): Observable<AuthResponseDto> {
    return this.#authApi.register(credentials).pipe(tap((session) => this.#session.set(session)));
  }

  refresh(): Observable<AuthResponseDto> {
    return this.#refresh$;
  }

  restoreSession(): Observable<boolean> {
    return this.refresh().pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  logout(): Observable<void> {
    return this.#authApi.logout().pipe(
      catchError(() => of(undefined)),
      tap(() => this.clearSession()),
    );
  }

  clearSession(): void {
    this.#session.set(null);
  }
}
