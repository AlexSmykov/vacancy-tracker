import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { APPLICATION_STATUSES } from '@vacancy-tracker/core';
import { CardComponent } from '../../shared/components/card/card.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { APPLICATION_STATUS_LABELS, REJECT_REASON_LABELS } from '../application/application.consts';
import { APPLICATION_ROUTE_PATHS, getApplicationRouteLink } from '../application/application.link';
import { DashboardActivityComponent } from './activity/dashboard-activity.component';
import { DashboardBarsComponent } from './bars/dashboard-bars.component';
import { DASHBOARD_ALL_TIME, DASHBOARD_STATUS_COLORS } from './dashboard.consts';
import { DashboardStore } from './dashboard.store';
import { DashboardBar, DashboardMetric } from './dashboard.type';
import { isSamePeriod, toShareText } from './dashboard.utils';
import { DashboardPeriodComponent } from './period/dashboard-period.component';
import { DashboardSourcesComponent } from './sources/dashboard-sources.component';
import { DashboardWaitingComponent } from './waiting/dashboard-waiting.component';

@Component({
  selector: 'vt-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeaderComponent,
    CardComponent,
    DashboardActivityComponent,
    DashboardBarsComponent,
    DashboardPeriodComponent,
    DashboardSourcesComponent,
    DashboardWaitingComponent,
  ],
  providers: [DashboardStore],
})
export default class DashboardComponent {
  readonly store = inject(DashboardStore);

  readonly newLink = getApplicationRouteLink(APPLICATION_ROUTE_PATHS.new);

  readonly isEmpty = computed(
    () =>
      !this.store.loading() &&
      !this.store.failed() &&
      isSamePeriod(this.store.period(), DASHBOARD_ALL_TIME) &&
      this.store.dashboard()?.sources.length === 0,
  );

  readonly metrics = computed<DashboardMetric[]>(() => {
    const dashboard = this.store.dashboard();

    if (!dashboard) {
      return [];
    }

    const { total, funnel, statuses } = dashboard;
    const notSent = statuses.find(({ status }) => status === APPLICATION_STATUSES.found);

    return [
      { label: 'Applications', value: total, hint: `${notSent?.count ?? 0} not sent yet` },
      {
        label: 'Sent',
        value: funnel.applied,
        hint: toShareText(this.store.appliedPercent(), 'applications'),
      },
      {
        label: 'Interviews',
        value: funnel.interview,
        hint: toShareText(this.store.interviewPercent(), 'sent'),
      },
      {
        label: 'Offers',
        value: funnel.offer,
        hint: toShareText(this.store.offerPercent(), 'interviews'),
      },
    ];
  });

  readonly statusBars = computed<DashboardBar[]>(() =>
    (this.store.dashboard()?.statuses ?? []).map(({ status, count }) => ({
      code: status,
      label: APPLICATION_STATUS_LABELS[status],
      value: count,
      color: DASHBOARD_STATUS_COLORS[status],
    })),
  );

  readonly rejectReasonBars = computed<DashboardBar[]>(() =>
    (this.store.dashboard()?.rejectReasons ?? []).map(({ rejectReasonCode, count }) => ({
      code: rejectReasonCode,
      label: REJECT_REASON_LABELS[rejectReasonCode],
      value: count,
      color: DASHBOARD_STATUS_COLORS.rejected,
    })),
  );
}
