import { Component, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { catchError, firstValueFrom, map, of } from 'rxjs';
import { AuthApiService } from '../../../../core/api/auth/auth-api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  applyNewPasswordValidators,
  applySameValueValidators,
} from '../../../../core/utils/form-validators.utils';
import { CardComponent } from '../../../../shared/components/card/card.component';
import { FormTextFieldComponent } from '../../../../shared/components/forms/controls/text-field/form-text-field.component';
import { FormComponent } from '../../../../shared/components/forms/form/form.component';
import { ACCOUNT_PROFILE_PASSWORD_CARD_EMPTY_VALUE } from './account-profile-password-card.const';
import { AccountProfilePasswordCardFormValue } from './account-profile-password-card.type';

@Component({
  selector: 'vt-account-profile-password-card',
  templateUrl: './account-profile-password-card.component.html',
  styleUrl: './account-profile-password-card.component.scss',
  imports: [MatButtonModule, CardComponent, FormComponent, FormTextFieldComponent],
})
export class AccountProfilePasswordCardComponent {
  readonly #authApi = inject(AuthApiService);
  readonly #notificationService = inject(NotificationService);

  readonly #passwords = signal<AccountProfilePasswordCardFormValue>(
    ACCOUNT_PROFILE_PASSWORD_CARD_EMPTY_VALUE,
  );

  readonly form = form(
    this.#passwords,
    (path) => {
      required(path.currentPassword, { message: 'Current password is required' });
      applyNewPasswordValidators(path.newPassword);
      required(path.passwordConfirmation, { message: 'Repeat the password' });
      applySameValueValidators(
        path.passwordConfirmation,
        path.newPassword,
        'Passwords do not match',
      );
    },
    { submission: { action: () => this.#changePassword() } },
  );

  async #changePassword(): Promise<void> {
    const { currentPassword, newPassword } = this.#passwords();

    const isChanged = await firstValueFrom(
      this.#authApi.changePassword({ currentPassword, newPassword }).pipe(
        map(() => true),
        catchError(() => of(false)),
      ),
    );

    if (isChanged) {
      this.form().reset(ACCOUNT_PROFILE_PASSWORD_CARD_EMPTY_VALUE);
      this.#notificationService.showSuccess('Password is changed');
    }
  }
}
