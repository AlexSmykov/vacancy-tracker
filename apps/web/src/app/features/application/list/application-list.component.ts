import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ApplicationDto, START_PAGE } from '@vacancy-tracker/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { PAGE_SIZE_OPTIONS, SOURCE_LABELS } from '../application.consts';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationDetailsRouteLink,
  getApplicationRouteLink,
} from '../application.link';
import { ApplicationStatusChipComponent } from '../status-chip/application-status-chip.component';
import { applicationListFeature } from './store/application-list.reducer';
import { ApplicationListPageActions } from './store/application-list.actions';

@Component({
  selector: 'vt-application-list',
  templateUrl: './application-list.component.html',
  styleUrl: './application-list.component.scss',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSortModule,
    MatTableModule,
    PageHeaderComponent,
    ApplicationStatusChipComponent,
  ],
})
export default class ApplicationListComponent {
  readonly #store = inject(Store);

  readonly columns = ['position', 'company', 'status', 'source', 'createdAt', 'vacancy'];
  readonly newLink = getApplicationRouteLink(APPLICATION_ROUTE_PATHS.new);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly startPage = START_PAGE;

  readonly items = this.#store.selectSignal(applicationListFeature.selectItems);
  readonly total = this.#store.selectSignal(applicationListFeature.selectTotal);
  readonly loading = this.#store.selectSignal(applicationListFeature.selectLoading);
  readonly search = this.#store.selectSignal(applicationListFeature.selectSearch);

  constructor() {
    this.#store.dispatch(ApplicationListPageActions.opened());
  }

  getDetailsLink(application: ApplicationDto): string[] {
    return getApplicationDetailsRouteLink(application.id);
  }

  getSourceLabel(application: ApplicationDto): string {
    return SOURCE_LABELS[application.sourceCode];
  }

  changePagination(event: PageEvent): void {
    this.#store.dispatch(
      ApplicationListPageActions.paginationChanged({
        pagination: { page: event.pageIndex + START_PAGE, pageSize: event.pageSize },
      }),
    );
  }

  changeSorting(sort: Sort): void {
    if (sort.direction === '') {
      return;
    }

    this.#store.dispatch(
      ApplicationListPageActions.sortingChanged({
        sorting: { sortBy: sort.active, sortOrder: sort.direction },
      }),
    );
  }
}
