import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { APP_ROUTE_PATHS, getAppRouteLink } from '../../app.link';
import { AuthService } from '../../core/services/auth.service';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from '../../features/auth/auth.link';

@Component({
  selector: 'vt-main-layout',
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, MatButtonModule, MatToolbarModule],
})
export default class MainLayoutComponent {
  readonly #authService = inject(AuthService);
  readonly #router = inject(Router);
  readonly #destroyRef = inject(DestroyRef);

  readonly homeLink = getAppRouteLink();
  readonly applicationLink = getAppRouteLink(APP_ROUTE_PATHS.application);

  readonly user = this.#authService.user;
  readonly isSigningOut = signal(false);

  constructor() {
    effect(() => {
      if (!this.#authService.isAuthenticated()) {
        void this.#router.navigate(getAuthRouteLink(AUTH_ROUTE_PATHS.login));
      }
    });
  }

  signOut(): void {
    if (this.isSigningOut()) {
      return;
    }

    this.isSigningOut.set(true);

    this.#authService.logout().pipe(takeUntilDestroyed(this.#destroyRef)).subscribe();
  }
}
