import { computed, inject, Service, signal } from '@angular/core';
import {
  AuthSessionDto,
  AuthUserDto,
  LoginRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/core';
import { catchError, map, Observable, of, share, tap } from 'rxjs';
import { AuthApiService } from '../api/auth/auth-api.service';

@Service({ autoProvided: true })
export class AuthService {
  readonly #authApi = inject(AuthApiService);
  readonly #session = signal<AuthSessionDto | null>(null);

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

  login(credentials: LoginRequestDto): Observable<AuthSessionDto> {
    return this.#authApi.login(credentials).pipe(tap((session) => this.#session.set(session)));
  }

  register(credentials: RegisterRequestDto): Observable<AuthSessionDto> {
    return this.#authApi.register(credentials).pipe(tap((session) => this.#session.set(session)));
  }

  refresh(): Observable<AuthSessionDto> {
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

  setUser(user: AuthUserDto): void {
    this.#session.update((session) => session && { ...session, user });
  }

  clearSession(): void {
    this.#session.set(null);
  }
}
