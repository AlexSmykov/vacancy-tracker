import { Component, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { PasswordResetRequestDto } from '@vacancy-tracker/core';
import { catchError, firstValueFrom, map, of } from 'rxjs';
import { AuthApiService } from '../../../core/api/auth/auth-api.service';
import { applyEmailValidators } from '../../../core/utils/form-validators.utils';
import { FormTextFieldComponent } from '../../../shared/components/forms/controls/text-field/form-text-field.component';
import { FormComponent } from '../../../shared/components/forms/form/form.component';
import { FormHeaderComponent } from '../../../shared/components/forms/header/form-header.component';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from '../auth.link';

@Component({
  selector: 'vt-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    FormComponent,
    FormHeaderComponent,
    FormTextFieldComponent,
  ],
})
export default class ForgotPasswordComponent {
  readonly #authApi = inject(AuthApiService);
  readonly #router = inject(Router);

  readonly loginLink = getAuthRouteLink(AUTH_ROUTE_PATHS.login);

  readonly #request = signal<PasswordResetRequestDto>({ email: '' });

  readonly form = form(this.#request, (path) => applyEmailValidators(path.email), {
    submission: { action: () => this.#sendCode() },
  });

  async #sendCode(): Promise<void> {
    const { email } = this.#request();

    const isSent = await firstValueFrom(
      this.#authApi.requestPasswordReset({ email }).pipe(
        map(() => true),
        catchError(() => of(false)),
      ),
    );

    if (isSent) {
      await this.#router.navigate(getAuthRouteLink(AUTH_ROUTE_PATHS.resetPassword), {
        state: { email },
      });
    }
  }
}
