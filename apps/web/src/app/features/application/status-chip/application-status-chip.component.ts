import { Component, computed, input } from '@angular/core';
import { ApplicationStatus } from '@vacancy-tracker/core';
import { APPLICATION_STATUS_LABELS } from '../application.consts';

@Component({
  selector: 'vt-application-status-chip',
  templateUrl: './application-status-chip.component.html',
  styleUrl: './application-status-chip.component.scss',
  host: { '[class]': 'status()' },
})
export class ApplicationStatusChipComponent {
  readonly status = input.required<ApplicationStatus>();

  readonly label = computed(() => APPLICATION_STATUS_LABELS[this.status()]);
}
