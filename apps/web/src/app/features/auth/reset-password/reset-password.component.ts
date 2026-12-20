import { Location } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { ACCOUNT_CODE_LENGTH, ACCOUNT_CODE_LIFETIME_MS, MINUTE_MS } from '@vacancy-tracker/core';
import { catchError, firstValueFrom, map, of } from 'rxjs';
import { AuthApiService } from '../../../core/api/auth/auth-api.service';
import { NotificationService } from '../../../core/services/notification.service';
import {
  applyAccountCodeValidators,
  applyEmailValidators,
  applyNewPasswordValidators,
  applySameValueValidators,
} from '../../../core/utils/form-validators.utils';
import { FormTextFieldComponent } from '../../../shared/components/forms/controls/text-field/form-text-field.component';
import { FormComponent } from '../../../shared/components/forms/form/form.component';
import { FormHeaderComponent } from '../../../shared/components/forms/header/form-header.component';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from '../auth.link';
import { ResetPasswordFormValue, ResetPasswordRouteState } from './reset-password.type';

@Component({
  selector: 'vt-reset-password',
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    FormComponent,
    FormHeaderComponent,
    FormTextFieldComponent,
  ],
})
export default class ResetPasswordComponent {
  readonly #authApi = inject(AuthApiService);
  readonly #notificationService = inject(NotificationService);
  readonly #router = inject(Router);
  readonly #location = inject(Location);

  readonly forgotPasswordLink = getAuthRouteLink(AUTH_ROUTE_PATHS.forgotPassword);
  readonly codeLength = ACCOUNT_CODE_LENGTH;
  readonly lifetimeMinutes = ACCOUNT_CODE_LIFETIME_MS / MINUTE_MS;

  readonly #value = signal<ResetPasswordFormValue>({
    email: this.#getSentEmail(),
    code: '',
    password: '',
    passwordConfirmation: '',
  });

  readonly form = form(
    this.#value,
    (path) => {
      applyEmailValidators(path.email);
      applyAccountCodeValidators(path.code);
      applyNewPasswordValidators(path.password);
      required(path.passwordConfirmation, { message: 'Repeat the password' });
      applySameValueValidators(path.passwordConfirmation, path.password, 'Passwords do not match');
    },
    { submission: { action: () => this.#savePassword() } },
  );

  #getSentEmail(): string {
    const state = this.#location.getState() as ResetPasswordRouteState | null;

    return typeof state?.email === 'string' ? state.email : '';
  }

  async #savePassword(): Promise<void> {
    const { email, code, password } = this.#value();

    const isSaved = await firstValueFrom(
      this.#authApi.confirmPasswordReset({ email, code: code.trim(), password }).pipe(
        map(() => true),
        catchError(() => of(false)),
      ),
    );

    if (isSaved) {
      await this.#router.navigate(getAuthRouteLink(AUTH_ROUTE_PATHS.login));
      this.#notificationService.showSuccess('Password is changed. Sign in with the new one');
    }
  }
}
