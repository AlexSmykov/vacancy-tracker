import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'vt-page-header',
  templateUrl: './page-header.component.html',
  styleUrl: './page-header.component.scss',
  imports: [RouterLink, MatButtonModule, MatIconModule],
})
export class PageHeaderComponent {
  readonly backLink = input<string[] | null>(null);
}
