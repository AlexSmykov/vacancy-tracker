import { DatePipe } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  ElementRef,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Store } from '@ngrx/store';
import { ApiTokenCreateDto, ApiTokenDto } from '@vacancy-tracker/core';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog.type';
import { CopyFieldComponent } from '../../../shared/components/copy-field/copy-field.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { VisibilityToggleComponent } from '../../../shared/components/visibility-toggle/visibility-toggle.component';
import { ApiTokenListCreateDialogComponent } from './create-dialog/api-token-list-create-dialog.component';
import { ApiTokenListMcpGuideComponent } from './mcp-guide/api-token-list-mcp-guide.component';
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
    CopyFieldComponent,
    ApiTokenListMcpGuideComponent,
  ],
})
export default class ApiTokenListComponent {
  readonly #store = inject(Store);
  readonly #dialog = inject(MatDialog);

  readonly columns = ['name', 'createdAt', 'lastUsedAt', 'actions'];
  readonly tokenMask = TOKEN_MASK;

  readonly items = this.#store.selectSignal(apiTokenListFeature.selectItems);
  readonly createdToken = this.#store.selectSignal(apiTokenListFeature.selectCreatedToken);
  readonly loading = this.#store.selectSignal(apiTokenListFeature.selectLoading);

  readonly createdSection = viewChild<ElementRef<HTMLElement>>('createdSection');

  readonly isTokenVisible = linkedSignal({
    source: this.createdToken,
    computation: () => false,
  });

  constructor() {
    this.#store.dispatch(ApiTokenListPageActions.opened());

    afterRenderEffect(() => {
      if (this.createdToken()) {
        this.createdSection()?.nativeElement.scrollIntoView({
          block: 'nearest',
          behavior: 'smooth',
        });
      }
    });
  }

  create(): void {
    this.#dialog
      .open<ApiTokenListCreateDialogComponent, void, ApiTokenCreateDto>(
        ApiTokenListCreateDialogComponent,
      )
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

  closeCreatedToken(): void {
    this.#store.dispatch(ApiTokenListPageActions.createdTokenClosed());
  }
}
