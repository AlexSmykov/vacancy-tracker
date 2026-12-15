import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DashboardSourceDto, Source } from '@vacancy-tracker/core';
import { CardComponent } from '../../../shared/components/card/card.component';
import { SOURCE_LABELS } from '../../application/application.consts';
import { calculateBarSize, calculateAsPercent } from '../dashboard.utils';

@Component({
  selector: 'vt-dashboard-sources',
  templateUrl: './dashboard-sources.component.html',
  styleUrl: './dashboard-sources.component.scss',
  imports: [CardComponent, MatButtonModule, MatIconModule],
})
export class DashboardSourcesComponent {
  readonly sources = input.required<DashboardSourceDto[]>();
  readonly selected = input.required<Source[]>();

  readonly toggled = output<Source>();
  readonly cleared = output<void>();

  readonly rows = computed(() => {
    const totals = this.sources().map(({ total }) => total);

    return this.sources().map((source) => ({
      ...source,
      label: SOURCE_LABELS[source.sourceCode],
      size: calculateBarSize(source.total, totals),
      percent: calculateAsPercent(source.interview, source.applied),
      isSelected: this.selected().includes(source.sourceCode),
    }));
  });
}
