import { Clipboard } from '@angular/cdk/clipboard';
import { DatePipe } from '@angular/common';
import { Component, inject, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Store } from '@ngrx/store';
import { ApiTokenCreateDto, ApiTokenDto } from '@vacancy-tracker/core';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.type';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { VisibilityToggleComponent } from '../../../shared/components/visibility-toggle/visibility-toggle.component';
import { ApiTokenCreateDialogComponent } from '../create-dialog/api-token-create-dialog.component';
import { ApiTokenListPageActions } from './store/api-token-list.actions';
import { apiTokenListFeature } from './store/api-token-list.reducer';

const TOKEN_MASK = '•'.repeat(32);

@Component({
  selector: 'vt-api-token-list',
  templateUrl: './api-token-list.component.html',
  styleUrl: './api-token-list.component.scss',
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
    PageHeaderComponent,
    VisibilityToggleComponent,
  ],
})
export default class ApiTokenListComponent {
  readonly #store = inject(Store);
  readonly #dialog = inject(MatDialog);
  readonly #clipboard = inject(Clipboard);
  readonly #notificationService = inject(NotificationService);

  readonly columns = ['name', 'createdAt', 'lastUsedAt', 'actions'];
  readonly tokenMask = TOKEN_MASK;

  readonly items = this.#store.selectSignal(apiTokenListFeature.selectItems);
  readonly createdToken = this.#store.selectSignal(apiTokenListFeature.selectCreatedToken);
  readonly loading = this.#store.selectSignal(apiTokenListFeature.selectLoading);

  readonly isTokenVisible = linkedSignal({
    source: this.createdToken,
    computation: () => false,
  });

  constructor() {
    this.#store.dispatch(ApiTokenListPageActions.opened());
  }

  create(): void {
    this.#dialog
      .open<ApiTokenCreateDialogComponent, void, ApiTokenCreateDto>(ApiTokenCreateDialogComponent)
      .afterClosed()
      .subscribe((dto) => {
        if (dto) {
          this.#store.dispatch(ApiTokenListPageActions.createSubmitted({ dto }));
        }
      });
  }

  confirmDelete(apiToken: ApiTokenDto): void {
    this.#dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        data: {
          title: 'Delete token?',
          message: `Everything that uses “${apiToken.name}” will lose access. This cannot be undone.`,
          confirmLabel: 'Delete',
        },
      })
      .afterClosed()
      .subscribe((isConfirmed) => {
        if (isConfirmed) {
          this.#store.dispatch(ApiTokenListPageActions.deleteConfirmed({ id: apiToken.id }));
        }
      });
  }

  copy(token: string): void {
    if (this.#clipboard.copy(token)) {
      this.#notificationService.showSuccess('Token copied');
    } else {
      this.#notificationService.showError('Could not copy the token, select it and copy manually');
    }
  }

  closeCreatedToken(): void {
    this.#store.dispatch(ApiTokenListPageActions.createdTokenClosed());
  }
}
