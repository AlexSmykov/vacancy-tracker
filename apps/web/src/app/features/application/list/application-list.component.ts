import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ApplicationDto, START_PAGE } from '@vacancy-tracker/core';
import { APPLICATION_STATUS_LABELS, PAGE_SIZE_OPTIONS, SOURCE_LABELS } from '../application.consts';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationFormRouteLink,
  getApplicationRouteLink,
} from '../application.link';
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
    MatPaginatorModule,
    MatProgressBarModule,
    MatSortModule,
    MatTableModule,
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

  getFormLink(application: ApplicationDto): string[] {
    return getApplicationFormRouteLink(application.id);
  }

  getStatusLabel(application: ApplicationDto): string {
    return APPLICATION_STATUS_LABELS[application.status];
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
