import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ApplicationStatusChangeDto } from '@vacancy-tracker/core';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.type';
import { EditedByComponent } from '../../../shared/components/edited-by/edited-by.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { REJECT_REASON_LABELS, SOURCE_LABELS } from '../application.consts';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationFormRouteLink,
  getApplicationRouteLink,
} from '../application.link';
import { ApplicationStatusChipComponent } from '../status-chip/application-status-chip.component';
import { ApplicationStatusDialogComponent } from '../status-dialog/application-status-dialog.component';
import { ApplicationStatusDialogData } from '../status-dialog/application-status-dialog.type';
import { ApplicationDetailsPageActions } from './store/application-details.actions';
import { applicationDetailsFeature } from './store/application-details.reducer';

const DELETE_DIALOG_DATA: ConfirmDialogData = {
  title: 'Delete application?',
  message: 'The application and its history will be removed for good.',
  confirmLabel: 'Delete',
};

@Component({
  selector: 'vt-application-details',
  templateUrl: './application-details.component.html',
  styleUrl: './application-details.component.scss',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatProgressBarModule,
    PageHeaderComponent,
    EditedByComponent,
    ApplicationStatusChipComponent,
  ],
})
export default class ApplicationDetailsComponent {
  readonly #store = inject(Store);
  readonly #dialog = inject(MatDialog);

  readonly applicationId = input.required<string>();

  readonly listLink = getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list);

  readonly application = this.#store.selectSignal(applicationDetailsFeature.selectApplication);
  readonly loading = this.#store.selectSignal(applicationDetailsFeature.selectLoading);

  readonly isMissing = computed(() => !this.application() && !this.loading());
  readonly formLink = computed(() => getApplicationFormRouteLink(this.applicationId()));
  readonly history = computed(() => [...(this.application()?.statusHistory ?? [])].reverse());

  readonly sourceLabel = computed(() => {
    const application = this.application();

    return application ? SOURCE_LABELS[application.sourceCode] : '';
  });

  readonly rejectReasonLabel = computed(() => {
    const code = this.application()?.rejectReasonCode;

    return code ? REJECT_REASON_LABELS[code] : null;
  });

  constructor() {
    effect(() => {
      const id = this.applicationId();

      untracked(() => this.#store.dispatch(ApplicationDetailsPageActions.opened({ id })));
    });
  }

  confirmDelete(): void {
    const id = this.applicationId();

    this.#dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        data: DELETE_DIALOG_DATA,
      })
      .afterClosed()
      .subscribe((isConfirmed) => {
        if (isConfirmed) {
          this.#store.dispatch(ApplicationDetailsPageActions.deleteConfirmed({ id }));
        }
      });
  }

  changeStatus(): void {
    const application = this.application();

    if (!application) {
      return;
    }

    this.#dialog
      .open<
        ApplicationStatusDialogComponent,
        ApplicationStatusDialogData,
        ApplicationStatusChangeDto
      >(ApplicationStatusDialogComponent, {
        data: { currentStatus: application.status, targetStatus: null },
      })
      .afterClosed()
      .subscribe((change) => {
        if (change) {
          this.#store.dispatch(
            ApplicationDetailsPageActions.statusChangeSubmitted({ id: application.id, change }),
          );
        }
      });
  }
}
