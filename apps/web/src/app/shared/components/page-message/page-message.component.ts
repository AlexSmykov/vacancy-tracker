import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'vt-page-message',
  templateUrl: './page-message.component.html',
  styleUrl: './page-message.component.scss',
  imports: [MatIconModule],
})
export class PageMessageComponent {
  readonly icon = input.required<string>();
  readonly heading = input.required<string>();
  readonly text = input<string | null>(null);
}
