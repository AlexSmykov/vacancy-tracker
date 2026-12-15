import { Component, input } from '@angular/core';

@Component({
  selector: 'vt-card',
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss',
})
export class CardComponent {
  readonly heading = input.required<string>();
  readonly hint = input<string | null>(null);
}
