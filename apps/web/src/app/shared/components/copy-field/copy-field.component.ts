import { Clipboard } from '@angular/cdk/clipboard';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'vt-copy-field',
  templateUrl: './copy-field.component.html',
  styleUrl: './copy-field.component.scss',
  imports: [MatButtonModule, MatIconModule],
})
export class CopyFieldComponent {
  readonly #clipboard = inject(Clipboard);
  readonly #notificationService = inject(NotificationService);

  readonly value = input.required<string>();
  readonly subject = input.required<string>();
  readonly shownValue = input<string | null>(null);
  readonly masked = input(false);

  readonly text = computed(() => this.shownValue() ?? this.value());

  copy(): void {
    if (this.#clipboard.copy(this.value())) {
      this.#notificationService.showSuccess(`${this.subject()} copied`);
    } else {
      this.#notificationService.showError('Could not copy, select the text and copy it manually');
    }
  }
}
