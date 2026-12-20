import { Component, inject, input, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { LoginRequestDto } from '@vacancy-tracker/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { getAppRouteLink } from '../../../app.link';
import { AuthService } from '../../../core/services/auth.service';
import { applyEmailValidators } from '../../../core/utils/form-validators.utils';
import { FormHeaderComponent } from '../../../shared/components/forms/header/form-header.component';
import { FormComponent } from '../../../shared/components/forms/form/form.component';
import { FormTextFieldComponent } from '../../../shared/components/forms/controls/text-field/form-text-field.component';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from '../auth.link';

@Component({
  selector: 'vt-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    FormComponent,
    FormHeaderComponent,
    FormTextFieldComponent,
  ],
})
export default class LoginComponent {
  readonly #authService = inject(AuthService);
  readonly #router = inject(Router);

  readonly returnUrl = input<string>();

  readonly registerLink = getAuthRouteLink(AUTH_ROUTE_PATHS.register);
  readonly forgotPasswordLink = getAuthRouteLink(AUTH_ROUTE_PATHS.forgotPassword);

  readonly #credentials = signal<LoginRequestDto>({ email: '', password: '' });

  readonly form = form(
    this.#credentials,
    (path) => {
      applyEmailValidators(path.email);
      required(path.password, { message: 'Password is required' });
    },
    { submission: { action: () => this.#signIn() } },
  );

  async #signIn(): Promise<void> {
    const session = await firstValueFrom(
      this.#authService.login(this.#credentials()).pipe(catchError(() => of(null))),
    );

    if (session) {
      const returnUrl = this.returnUrl();

      if (returnUrl) {
        await this.#router.navigateByUrl(returnUrl);
      } else {
        await this.#router.navigate(getAppRouteLink());
      }
    }
  }
}
