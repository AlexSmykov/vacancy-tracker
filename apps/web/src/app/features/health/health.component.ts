import { Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { HealthApiService } from '../../core/api/health/health-api.service';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  selector: 'vt-health',
  templateUrl: './health.component.html',
  styleUrl: './health.component.scss',
  imports: [RouterModule],
})
export default class HealthComponent {
  readonly #healthApiService = inject(HealthApiService);

  readonly status = toSignal(this.#healthApiService.getStatus());
}
