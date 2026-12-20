import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatRipple } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { APP_ROUTE_PATHS, getAppRouteLink } from '../../app.link';
import { AuthService } from '../../core/services/auth.service';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from '../../features/auth/auth.link';
import { MAIN_LAYOUT_COMPACT_QUERY, MAIN_LAYOUT_NAV_ITEMS } from './main-layout.consts';
import { getActiveNavItem } from './main-layout.utils';

@Component({
  selector: 'vt-main-layout',
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
  imports: [RouterLink, RouterOutlet, MatButtonModule, MatIconModule, MatRipple, MatTooltipModule],
  host: { '[class.compact]': 'isCompact()' },
})
export default class MainLayoutComponent {
  readonly #authService = inject(AuthService);
  readonly #router = inject(Router);
  readonly #destroyRef = inject(DestroyRef);
  readonly #breakpointObserver = inject(BreakpointObserver);

  readonly homeLink = getAppRouteLink();
  readonly profileLink = getAppRouteLink(APP_ROUTE_PATHS.profile);
  readonly navItems = MAIN_LAYOUT_NAV_ITEMS;

  readonly user = this.#authService.user;
  readonly isSigningOut = signal(false);

  readonly #url = toSignal(
    this.#router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.#router.url },
  );

  readonly isCompact = toSignal(
    this.#breakpointObserver.observe(MAIN_LAYOUT_COMPACT_QUERY).pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  readonly activeNavItem = computed(() => getActiveNavItem(this.#url(), this.navItems));
  readonly userInitial = computed(() => this.user()?.email.charAt(0).toUpperCase() ?? '');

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
