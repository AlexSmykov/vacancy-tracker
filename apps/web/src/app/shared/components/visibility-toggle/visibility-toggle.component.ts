import { Component, computed, input, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vt-visibility-toggle',
  templateUrl: './visibility-toggle.component.html',
  styleUrl: './visibility-toggle.component.scss',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
})
export class VisibilityToggleComponent {
  readonly visible = model(false);
  readonly subject = input.required<string>();

  readonly label = computed(() => `${this.visible() ? 'Hide' : 'Show'} ${this.subject()}`);
  readonly icon = computed(() => (this.visible() ? 'visibility_off' : 'visibility'));

  toggle(): void {
    this.visible.update((isVisible) => !isVisible);
  }
}
