import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthUserDto } from '@vacancy-tracker/core';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  ACCOUNT_PROFILE_TESTING_USER as user,
  signInForTesting,
} from '../account-profile-testing.utils';
import { AccountProfileNotificationCardComponent } from './account-profile-notification-card.component';

const NOTIFICATIONS_URL = '/api/account/notifications';

describe('AccountProfileNotificationCardComponent', () => {
  let fixture: ComponentFixture<AccountProfileNotificationCardComponent>;
  let httpMock: HttpTestingController;
  let authService: AuthService;

  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getToggle(): HTMLButtonElement | null {
    return getElement().querySelector<HTMLButtonElement>('mat-slide-toggle button');
  }

  async function createComponent(currentUser: AuthUserDto = user): Promise<void> {
    await signInForTesting(currentUser);

    fixture = TestBed.createComponent(AccountProfileNotificationCardComponent);

    await fixture.whenStable();
  }

  beforeEach(async () => {
    notificationServiceMock.showSuccess.mockClear();

    await TestBed.configureTestingModule({
      imports: [AccountProfileNotificationCardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('turns notifications on and updates the session', async () => {
    await createComponent();

    getToggle()?.click();

    const request = httpMock.expectOne(NOTIFICATIONS_URL);

    expect(request.request.body).toEqual({ emailNotifications: true });

    request.flush({ ...user, emailNotifications: true });
    await fixture.whenStable();

    expect(authService.user()?.emailNotifications).toBe(true);
    expect(getToggle()?.getAttribute('aria-checked')).toBe('true');
  });

  it('returns the switch back when the change is rejected', async () => {
    await createComponent();

    getToggle()?.click();

    httpMock
      .expectOne(NOTIFICATIONS_URL)
      .flush({ message: 'Confirm your email' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();

    expect(authService.user()?.emailNotifications).toBe(false);
    expect(getToggle()?.getAttribute('aria-checked')).toBe('false');
  });

  it('locks the switch until the email is confirmed', async () => {
    await createComponent({ ...user, emailVerified: false });

    expect(getToggle()?.disabled).toBe(true);
    expect(getElement().textContent).toContain('Confirm your email to turn notifications on');
  });

  it('lets turn notifications off even when the email is not confirmed', async () => {
    await createComponent({ ...user, emailVerified: false, emailNotifications: true });

    expect(getToggle()?.disabled).toBe(false);
  });
});
