import { DatePipe, formatDate } from '@angular/common';
import { Component, computed, inject, input, LOCALE_ID } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DashboardActivityDto, DAY_MS, WEEK_MS } from '@vacancy-tracker/core';
import { CardComponent } from '../../../shared/components/card/card.component';
import {
  DASHBOARD_ACTIVITY_LABELS,
  DASHBOARD_COMPACT_ACTIVITY,
  DASHBOARD_DENSE_ACTIVITY,
  DASHBOARD_MAX_DAILY_DAYS,
} from '../dashboard.consts';
import { calculateBarSize, mergeIntoWeeks } from '../dashboard.utils';

@Component({
  selector: 'vt-dashboard-activity',
  templateUrl: './dashboard-activity.component.html',
  styleUrl: './dashboard-activity.component.scss',
  imports: [CardComponent, DatePipe, MatTooltipModule],
})
export class DashboardActivityComponent {
  readonly #locale = inject(LOCALE_ID);

  readonly days = input.required<DashboardActivityDto[]>();

  readonly isDaily = computed(() => this.days().length <= DASHBOARD_MAX_DAILY_DAYS);
  readonly items = computed(() => (this.isDaily() ? this.days() : mergeIntoWeeks(this.days())));
  readonly isCompact = computed(() => this.items().length > DASHBOARD_COMPACT_ACTIVITY);
  readonly isDense = computed(() => this.items().length > DASHBOARD_DENSE_ACTIVITY);

  readonly hint = computed(() =>
    this.isDaily()
      ? 'What was added and sent during the period, by day'
      : 'What was added and sent during the period, by week. Weeks start on Monday',
  );

  readonly columns = computed(() => {
    const items = this.items();
    const values = items.flatMap(({ found, applied }) => [found, applied]);
    const labelStep = this.isCompact() ? Math.ceil(items.length / DASHBOARD_ACTIVITY_LABELS) : 1;

    return items.map((item, index) => ({
      ...item,
      text: this.#toText(item),
      hasLabel: index % labelStep === 0,
      isExtraLabel: index % (labelStep * 2) !== 0,
      foundSize: calculateBarSize(item.found, values),
      appliedSize: calculateBarSize(item.applied, values),
    }));
  });

  #toText({ date, found, applied }: DashboardActivityDto): string {
    const dates = this.isDaily()
      ? this.#formatDate(date, 'EEE, MMM d, y')
      : `${this.#formatDate(date, 'MMM d')} – ${this.#formatDate(date + WEEK_MS - DAY_MS, 'MMM d, y')}`;

    return `${dates}: ${found} added, ${applied} sent`;
  }

  #formatDate(time: number, format: string): string {
    return formatDate(time, format, this.#locale, 'UTC');
  }
}
