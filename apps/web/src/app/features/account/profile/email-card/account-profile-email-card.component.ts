import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  ACCOUNT_CODE_LENGTH,
  ACCOUNT_CODE_LIFETIME_MS,
  EmailVerificationConfirmRequestDto,
  MINUTE_MS,
} from '@vacancy-tracker/core';
import { catchError, EMPTY, finalize, firstValueFrom, Observable, switchMap } from 'rxjs';
import { AccountApiService } from '../../../../core/api/account/account-api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { applyAccountCodeValidators } from '../../../../core/utils/form-validators.utils';
import { CardComponent } from '../../../../shared/components/card/card.component';
import { FormTextFieldComponent } from '../../../../shared/components/forms/controls/text-field/form-text-field.component';
import { FormComponent } from '../../../../shared/components/forms/form/form.component';

@Component({
  selector: 'vt-account-profile-email-card',
  templateUrl: './account-profile-email-card.component.html',
  styleUrl: './account-profile-email-card.component.scss',
  imports: [MatButtonModule, MatIconModule, CardComponent, FormComponent, FormTextFieldComponent],
})
export class AccountProfileEmailCardComponent {
  readonly #accountApi = inject(AccountApiService);
  readonly #authService = inject(AuthService);
  readonly #notificationService = inject(NotificationService);
  readonly #destroyRef = inject(DestroyRef);

  readonly user = this.#authService.user;
  readonly isCodeSending = signal(false);
  readonly isCodeRequested = signal(false);
  readonly codeLength = ACCOUNT_CODE_LENGTH;
  readonly codeLifetimeMinutes = ACCOUNT_CODE_LIFETIME_MS / MINUTE_MS;

  readonly #code = signal<EmailVerificationConfirmRequestDto>({ code: '' });

  readonly codeForm = form(this.#code, (path) => applyAccountCodeValidators(path.code), {
    submission: { action: () => this.#confirmEmail() },
  });

  sendCode(): void {
    this.isCodeSending.set(true);

    this.#accountApi
      .requestEmailVerification()
      .pipe(
        catchError((error: unknown) => {
          if (
            error instanceof HttpErrorResponse &&
            error.status === HttpStatusCode.TooManyRequests
          ) {
            this.isCodeRequested.set(true);
          }

          return this.#restoreSessionAfterConflict(error);
        }),
        finalize(() => this.isCodeSending.set(false)),
        takeUntilDestroyed(this.#destroyRef),
      )
      .subscribe(() => {
        this.isCodeRequested.set(true);
        this.codeForm().reset({ code: '' });
        this.#notificationService.showSuccess('The code is sent, check your inbox');
      });
  }

  #restoreSessionAfterConflict(error: unknown): Observable<never> {
    return error instanceof HttpErrorResponse && error.status === HttpStatusCode.Conflict
      ? this.#authService.restoreSession().pipe(switchMap(() => EMPTY))
      : EMPTY;
  }

  async #confirmEmail(): Promise<void> {
    const user = await firstValueFrom(
      this.#accountApi
        .confirmEmailVerification({ code: this.#code().code.trim() })
        .pipe(catchError((error: unknown) => this.#restoreSessionAfterConflict(error))),
      { defaultValue: null },
    );

    if (user) {
      this.#authService.setUser(user);
      this.#notificationService.showSuccess('Email is confirmed');
    }
  }
}
