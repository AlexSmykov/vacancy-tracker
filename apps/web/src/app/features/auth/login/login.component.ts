import { Component, inject, input, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { LoginRequestDto } from '@vacancy-tracker/shared-types';
import { catchError, firstValueFrom, of } from 'rxjs';
import { getAppRouteLink } from '../../../app.link';
import { AuthService } from '../../../core/services/auth.service';
import { applyEmailRules } from '../../../core/utils/form-rules.utils';
import { FormHeaderComponent } from '../../../shared/components/form-header/form-header.component';
import { FormComponent } from '../../../shared/components/form/form.component';
import { TextFieldComponent } from '../../../shared/components/text-field/text-field.component';
import { AUTH_PATH, getAuthRouteLink } from '../auth.link';

@Component({
  selector: 'vt-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  imports: [RouterLink, MatButtonModule, FormComponent, FormHeaderComponent, TextFieldComponent],
})
export default class LoginComponent {
  readonly #authService = inject(AuthService);
  readonly #router = inject(Router);

  readonly returnUrl = input<string>();

  readonly registerLink = getAuthRouteLink(AUTH_PATH.register);

  readonly #credentials = signal<LoginRequestDto>({ email: '', password: '' });

  readonly form = form(
    this.#credentials,
    (path) => {
      applyEmailRules(path.email);
      required(path.password, { message: 'Password is required' });
    },
    { submission: { action: () => this.#signIn() } },
  );

  async #signIn(): Promise<void> {
    const session = await firstValueFrom(
      this.#authService.login(this.#credentials()).pipe(catchError(() => of(null))),
    );

    if (session) {
      await this.#router.navigateByUrl(this.returnUrl() ?? getAppRouteLink());
    }
  }
}
