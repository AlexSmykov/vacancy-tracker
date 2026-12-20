import { Component, inject, signal } from '@angular/core';
import { form, FormRoot } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ApiTokenCreateDto } from '@vacancy-tracker/core';
import { applyTextValidators } from '../../../../core/utils/form-validators.utils';
import { FormTextFieldComponent } from '../../../../shared/components/forms/controls/text-field/form-text-field.component';

@Component({
  selector: 'vt-api-token-list-create-dialog',
  templateUrl: './api-token-list-create-dialog.component.html',
  styleUrl: './api-token-list-create-dialog.component.scss',
  imports: [FormRoot, MatButtonModule, MatDialogModule, FormTextFieldComponent],
})
export class ApiTokenListCreateDialogComponent {
  readonly #dialogRef =
    inject<MatDialogRef<ApiTokenListCreateDialogComponent, ApiTokenCreateDto>>(MatDialogRef);

  readonly #draft = signal<ApiTokenCreateDto>({ name: '' });

  readonly form = form(
    this.#draft,
    (path) => {
      applyTextValidators(path.name, 'Name');
    },
    { submission: { action: async () => this.#save() } },
  );

  #save(): void {
    this.#dialogRef.close({ name: this.#draft().name.trim() });
  }
}
