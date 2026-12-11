import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import {
  APPLICATION_STATUSES,
  ApplicationDto,
  ApplicationStatus,
  ApplicationStatusChangeDto,
} from '@vacancy-tracker/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  SOURCE_LABELS,
} from '../application.consts';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationDetailsRouteLink,
  getApplicationRouteLink,
} from '../application.link';
import { ApplicationStatusDialogComponent } from '../status-dialog/application-status-dialog.component';
import { ApplicationStatusDialogData } from '../status-dialog/application-status-dialog.type';
import { ApplicationBoardPageActions } from './store/application-board.actions';
import { applicationBoardFeature } from './store/application-board.reducer';

@Component({
  selector: 'vt-application-board',
  templateUrl: './application-board.component.html',
  styleUrl: './application-board.component.scss',
  imports: [
    DatePipe,
    RouterLink,
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeaderComponent,
  ],
})
export default class ApplicationBoardComponent {
  readonly #store = inject(Store);
  readonly #dialog = inject(MatDialog);

  readonly newLink = getApplicationRouteLink(APPLICATION_ROUTE_PATHS.new);

  readonly items = this.#store.selectSignal(applicationBoardFeature.selectItems);
  readonly loading = this.#store.selectSignal(applicationBoardFeature.selectLoading);

  readonly columns = computed(() =>
    APPLICATION_STATUS_ORDER.map((status) => ({
      status,
      label: APPLICATION_STATUS_LABELS[status],
      items: this.items().filter((item) => item.status === status),
    })),
  );

  constructor() {
    this.#store.dispatch(ApplicationBoardPageActions.opened());
  }

  getDetailsLink(application: ApplicationDto): string[] {
    return getApplicationDetailsRouteLink(application.id);
  }

  getSourceLabel(application: ApplicationDto): string {
    return SOURCE_LABELS[application.sourceCode];
  }

  drop(event: CdkDragDrop<ApplicationStatus, ApplicationStatus, ApplicationDto>): void {
    const application = event.item.data;
    const status = event.container.data;

    if (application.status === status) {
      return;
    }

    if (status === APPLICATION_STATUSES.rejected) {
      this.#askRejectReason(application);

      return;
    }

    this.#changeStatus(application, { status, rejectReasonCode: null, comment: null });
  }

  #askRejectReason(application: ApplicationDto): void {
    this.#dialog
      .open<
        ApplicationStatusDialogComponent,
        ApplicationStatusDialogData,
        ApplicationStatusChangeDto
      >(ApplicationStatusDialogComponent, {
        data: { currentStatus: application.status, targetStatus: APPLICATION_STATUSES.rejected },
      })
      .afterClosed()
      .subscribe((change) => {
        if (change) {
          this.#changeStatus(application, change);
        }
      });
  }

  #changeStatus(application: ApplicationDto, change: ApplicationStatusChangeDto): void {
    this.#store.dispatch(
      ApplicationBoardPageActions.statusChangeRequested({ id: application.id, change }),
    );
  }
}
