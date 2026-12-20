import { Component } from '@angular/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AccountProfileNameCardComponent } from './name-card/account-profile-name-card.component';
import { AccountProfileNotificationCardComponent } from './notification-card/account-profile-notification-card.component';

@Component({
  selector: 'vt-account-profile',
  templateUrl: './account-profile.component.html',
  styleUrl: './account-profile.component.scss',
  imports: [
    PageHeaderComponent,
    AccountProfileNameCardComponent,
    AccountProfileNotificationCardComponent,
  ],
})
export default class AccountProfileComponent {}
