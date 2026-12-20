import { Component, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { RegisterRequestDto } from '@vacancy-tracker/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { getAppRouteLink } from '../../../app.link';
import { AuthService } from '../../../core/services/auth.service';
import {
  applyEmailValidators,
  applyNewPasswordValidators,
  applyPersonNameValidators,
  applySameValueValidators,
} from '../../../core/utils/form-validators.utils';
import { FormHeaderComponent } from '../../../shared/components/forms/header/form-header.component';
import { FormComponent } from '../../../shared/components/forms/form/form.component';
import { FormTextFieldComponent } from '../../../shared/components/forms/controls/text-field/form-text-field.component';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from '../auth.link';

type RegisterFormValue = RegisterRequestDto & {
  passwordConfirmation: string;
};

@Component({
  selector: 'vt-register',
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    FormComponent,
    FormHeaderComponent,
    FormTextFieldComponent,
  ],
})
export default class RegisterComponent {
  readonly #authService = inject(AuthService);
  readonly #router = inject(Router);

  readonly loginLink = getAuthRouteLink(AUTH_ROUTE_PATHS.login);

  readonly #registration = signal<RegisterFormValue>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    passwordConfirmation: '',
  });

  readonly form = form(
    this.#registration,
    (path) => {
      applyPersonNameValidators(path.firstName, 'First name');
      applyPersonNameValidators(path.lastName, 'Last name');
      applyEmailValidators(path.email);
      applyNewPasswordValidators(path.password);
      required(path.passwordConfirmation, { message: 'Repeat the password' });
      applySameValueValidators(path.passwordConfirmation, path.password, 'Passwords do not match');
    },
    { submission: { action: () => this.#createAccount() } },
  );

  async #createAccount(): Promise<void> {
    const { firstName, lastName, email, password } = this.#registration();

    const session = await firstValueFrom(
      this.#authService
        .register({ firstName: firstName.trim(), lastName: lastName.trim(), email, password })
        .pipe(catchError(() => of(null))),
    );

    if (session) {
      await this.#router.navigate(getAppRouteLink());
    }
  }
}
