import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { getAppRouteLink } from '../../app.link';
import { AuthService } from '../../core/services/auth.service';
import { AUTH_PATH, getAuthRouteLink } from '../../features/auth/auth.link';

@Component({
  selector: 'vt-main-layout',
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
  imports: [RouterLink, RouterOutlet, MatButtonModule, MatToolbarModule],
})
export default class MainLayoutComponent {
  readonly #authService = inject(AuthService);
  readonly #router = inject(Router);
  readonly #destroyRef = inject(DestroyRef);

  readonly homeLink = getAppRouteLink();

  readonly user = this.#authService.user;
  readonly isSigningOut = signal(false);

  constructor() {
    effect(() => {
      if (!this.#authService.isAuthenticated()) {
        void this.#router.navigateByUrl(getAuthRouteLink(AUTH_PATH.login));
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
