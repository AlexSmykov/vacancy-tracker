import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { DateRange, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { provideAppDateAdapter } from '../../../shared/date-adapter/date-adapter';
import { DASHBOARD_PERIOD_PRESETS } from '../dashboard.consts';
import { DashboardPeriod, DashboardPeriodPreset } from '../dashboard.type';
import { isSamePeriod, toPresetPeriod } from '../dashboard.utils';

@Component({
  selector: 'vt-dashboard-period',
  templateUrl: './dashboard-period.component.html',
  styleUrl: './dashboard-period.component.scss',
  imports: [MatButtonToggleModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  providers: [provideAppDateAdapter()],
})
export class DashboardPeriodComponent {
  readonly period = input.required<DashboardPeriod>();

  readonly changed = output<DashboardPeriod>();

  readonly presets = DASHBOARD_PERIOD_PRESETS;
  readonly today = new Date();

  readonly draft = linkedSignal(() => this.period());

  readonly selectedPreset = computed(() => {
    const today = new Date();

    return (
      this.presets.find(({ days }) => isSamePeriod(toPresetPeriod(days, today), this.period())) ??
      null
    );
  });

  selectPreset({ days }: DashboardPeriodPreset): void {
    this.changed.emit(toPresetPeriod(days, new Date()));
  }

  changeRange(range: DateRange<Date> | null): void {
    const period = { start: range?.start ?? null, end: range?.end ?? null };

    this.draft.set(period);

    if (period.start && period.end) {
      this.changed.emit(period);
    }
  }

  dropUnfinishedRange(): void {
    this.draft.set(this.period());
  }
}
