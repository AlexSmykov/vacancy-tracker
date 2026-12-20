import { Component, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { ProfileRequestDto } from '@vacancy-tracker/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { AccountApiService } from '../../../../core/api/account/account-api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { applyPersonNameValidators } from '../../../../core/utils/form-validators.utils';
import { CardComponent } from '../../../../shared/components/card/card.component';
import { FormTextFieldComponent } from '../../../../shared/components/forms/controls/text-field/form-text-field.component';
import { FormComponent } from '../../../../shared/components/forms/form/form.component';

@Component({
  selector: 'vt-account-profile-name-card',
  templateUrl: './account-profile-name-card.component.html',
  styleUrl: './account-profile-name-card.component.scss',
  imports: [MatButtonModule, CardComponent, FormComponent, FormTextFieldComponent],
})
export class AccountProfileNameCardComponent {
  readonly #accountApi = inject(AccountApiService);
  readonly #authService = inject(AuthService);
  readonly #notificationService = inject(NotificationService);

  readonly #name = signal<ProfileRequestDto>({
    firstName: this.#authService.user()?.firstName ?? '',
    lastName: this.#authService.user()?.lastName ?? '',
  });

  readonly form = form(
    this.#name,
    (path) => {
      applyPersonNameValidators(path.firstName, 'First name');
      applyPersonNameValidators(path.lastName, 'Last name');
    },
    { submission: { action: () => this.#saveName() } },
  );

  async #saveName(): Promise<void> {
    const { firstName, lastName } = this.#name();

    const user = await firstValueFrom(
      this.#accountApi
        .updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() })
        .pipe(catchError(() => of(null))),
    );

    if (user) {
      this.#authService.setUser(user);
      this.form().reset({ firstName: user.firstName ?? '', lastName: user.lastName ?? '' });
      this.#notificationService.showSuccess('Name is saved');
    }
  }
}
