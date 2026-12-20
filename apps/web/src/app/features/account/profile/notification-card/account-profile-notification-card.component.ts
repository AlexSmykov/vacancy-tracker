import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { finalize } from 'rxjs';
import { AccountApiService } from '../../../../core/api/account/account-api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CardComponent } from '../../../../shared/components/card/card.component';

@Component({
  selector: 'vt-account-profile-notification-card',
  templateUrl: './account-profile-notification-card.component.html',
  styleUrl: './account-profile-notification-card.component.scss',
  imports: [MatSlideToggleModule, CardComponent],
})
export class AccountProfileNotificationCardComponent {
  readonly #accountApi = inject(AccountApiService);
  readonly #authService = inject(AuthService);
  readonly #destroyRef = inject(DestroyRef);

  readonly user = this.#authService.user;
  readonly isSaving = signal(false);

  toggle(change: MatSlideToggleChange): void {
    this.isSaving.set(true);

    this.#accountApi
      .updateNotifications({ emailNotifications: change.checked })
      .pipe(
        finalize(() => this.isSaving.set(false)),
        takeUntilDestroyed(this.#destroyRef),
      )
      .subscribe({
        next: (user) => this.#authService.setUser(user),
        error: () => {
          change.source.checked = !change.checked;
        },
      });
  }
}
