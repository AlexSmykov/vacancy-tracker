import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DASHBOARD_WAITING_DAYS, DashboardWaitingDto, DAY_MS } from '@vacancy-tracker/core';
import { CardComponent } from '../../../shared/components/card/card.component';
import { getApplicationDetailsRouteLink } from '../../application/application.link';

@Component({
  selector: 'vt-dashboard-waiting',
  templateUrl: './dashboard-waiting.component.html',
  styleUrl: './dashboard-waiting.component.scss',
  imports: [CardComponent, RouterLink],
})
export class DashboardWaitingComponent {
  readonly items = input.required<DashboardWaitingDto[]>();
  readonly total = input.required<number>();

  readonly hint = `Sent ${DASHBOARD_WAITING_DAYS} days ago or earlier, whatever the period is`;

  readonly rows = computed(() => {
    const now = Date.now();

    return this.items().map((item) => ({
      ...item,
      link: getApplicationDetailsRouteLink(item.id),
      days: Math.floor((now - item.appliedAt) / DAY_MS),
    }));
  });

  readonly hiddenCount = computed(() => this.total() - this.items().length);
}
