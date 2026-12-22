import { Component, computed, inject, signal } from '@angular/core';
import { form, FormRoot, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { APPLICATION_STATUS_CODES, ApplicationStatusChangeDto } from '@vacancy-tracker/core';
import { applyTextLengthValidators } from '../../../core/utils/form-validators.utils';
import { FormSelectFieldComponent } from '../../../shared/components/forms/controls/select-field/form-select-field.component';
import { FormTextFieldComponent } from '../../../shared/components/forms/controls/text-field/form-text-field.component';
import { APPLICATION_STATUS_OPTIONS, REJECT_REASON_OPTIONS } from '../application.consts';
import {
  ApplicationStatusDialogData,
  ApplicationStatusDraft,
} from './application-status-dialog.type';
import { toApplicationStatusChangeDto } from './application-status-dialog.utils';

@Component({
  selector: 'vt-application-status-dialog',
  templateUrl: './application-status-dialog.component.html',
  styleUrl: './application-status-dialog.component.scss',
  imports: [
    FormRoot,
    MatButtonModule,
    MatDialogModule,
    FormSelectFieldComponent,
    FormTextFieldComponent,
  ],
})
export class ApplicationStatusDialogComponent {
  readonly #dialogRef =
    inject<MatDialogRef<ApplicationStatusDialogComponent, ApplicationStatusChangeDto>>(
      MatDialogRef,
    );
  readonly #data = inject<ApplicationStatusDialogData>(MAT_DIALOG_DATA);

  readonly statusOptions = APPLICATION_STATUS_OPTIONS.filter(
    (option) => option.value !== this.#data.currentStatus,
  );
  readonly rejectReasonOptions = REJECT_REASON_OPTIONS;

  readonly #draft = signal<ApplicationStatusDraft>({
    status: this.#data.targetStatus,
    rejectReasonCode: null,
    comment: '',
  });

  readonly isRejected = computed(() => this.#draft().status === APPLICATION_STATUS_CODES.rejected);

  readonly form = form(
    this.#draft,
    (path) => {
      required(path.status, { message: 'Choose a status' });
      required(path.rejectReasonCode, {
        message: 'Choose a reason',
        when: ({ valueOf }) => valueOf(path.status) === APPLICATION_STATUS_CODES.rejected,
      });
      applyTextLengthValidators(path.comment);
    },
    { submission: { action: async () => this.#save() } },
  );

  #save(): void {
    const change = toApplicationStatusChangeDto(this.#draft());

    if (change) {
      this.#dialogRef.close(change);
    }
  }
}
