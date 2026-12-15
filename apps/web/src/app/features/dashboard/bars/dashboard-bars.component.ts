import { Component, computed, input } from '@angular/core';
import { DashboardBar } from '../dashboard.type';
import { calculateBarSize } from '../dashboard.utils';

@Component({
  selector: 'vt-dashboard-bars',
  templateUrl: './dashboard-bars.component.html',
  styleUrl: './dashboard-bars.component.scss',
})
export class DashboardBarsComponent {
  readonly bars = input.required<DashboardBar[]>();
  readonly emptyText = input('Nothing to show');

  readonly rows = computed(() => {
    const values = this.bars().map(({ value }) => value);

    return this.bars().map((bar) => ({ ...bar, size: calculateBarSize(bar.value, values) }));
  });
}
