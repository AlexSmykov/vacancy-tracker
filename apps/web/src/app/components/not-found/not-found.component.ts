import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { getAppRouteLink } from '../../app.link';
import { PageMessageComponent } from '../../shared/components/page-message/page-message.component';

@Component({
  selector: 'vt-not-found',
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
  imports: [RouterLink, MatButtonModule, PageMessageComponent],
})
export default class NotFoundComponent {
  readonly homeLink = getAppRouteLink();
}
