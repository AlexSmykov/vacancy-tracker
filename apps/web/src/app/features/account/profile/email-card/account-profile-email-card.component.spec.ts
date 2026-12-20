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
import { AccountProfileEmailCardComponent } from './account-profile-email-card.component';

const VERIFICATION_URL = '/api/account/email-verification/request';
const CONFIRMATION_URL = '/api/account/email-verification/confirm';

describe('AccountProfileEmailCardComponent', () => {
  let fixture: ComponentFixture<AccountProfileEmailCardComponent>;
  let component: AccountProfileEmailCardComponent;
  let httpMock: HttpTestingController;
  let authService: AuthService;

  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  function getSendButton(): HTMLButtonElement | null {
    return getElement().querySelector<HTMLButtonElement>('.confirmation .send');
  }

  async function requestCode(): Promise<void> {
    getSendButton()?.click();
    httpMock.expectOne(VERIFICATION_URL).flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();
    notificationServiceMock.showSuccess.mockClear();
  }

  async function createComponent(currentUser: AuthUserDto = user): Promise<void> {
    await signInForTesting(currentUser);

    fixture = TestBed.createComponent(AccountProfileEmailCardComponent);
    component = fixture.componentInstance;

    await fixture.whenStable();
  }

  beforeEach(async () => {
    notificationServiceMock.showSuccess.mockClear();

    await TestBed.configureTestingModule({
      imports: [AccountProfileEmailCardComponent],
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

  it('shows the email with its state', async () => {
    await createComponent();

    expect(getElement().querySelector('.address')?.textContent).toBe('user@example.com');
    expect(getElement().querySelector('.status')?.textContent).toContain('Confirmed');
  });

  it('does not ask for the confirmation code when the email is confirmed', async () => {
    await createComponent();

    expect(getElement().querySelector('.confirmation')).toBeNull();
  });

  it('sends no code until the user asks for it', async () => {
    await createComponent({ ...user, emailVerified: false });

    httpMock.expectNone(VERIFICATION_URL);
    expect(getElement().querySelector('.confirmation input')).toBeNull();
    expect(getElement().querySelector('.confirmation-text')?.textContent).toContain(
      'We will email you a 6-digit code',
    );
    expect(getSendButton()?.textContent?.trim()).toBe('Send the code');
  });

  it('sends the code by the button and then asks for it', async () => {
    await createComponent({ ...user, emailVerified: false });

    getSendButton()?.click();
    await fixture.whenStable();

    const request = httpMock.expectOne(VERIFICATION_URL);

    expect(request.request.method).toBe('POST');
    expect(getSendButton()?.disabled).toBe(true);

    request.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    const input = getElement().querySelector<HTMLInputElement>('.confirmation input');

    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith(
      'The code is sent, check your inbox',
    );
    expect(getElement().querySelector('.confirmation-text')?.textContent).toContain('15 minutes');

    expect(getElement().querySelector('.confirmation-text')?.textContent).toContain(
      'We sent a 6-digit code to this address',
    );
    expect(input?.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input?.getAttribute('inputmode')).toBe('numeric');
    expect(getSendButton()?.textContent?.trim()).toBe('Send again');
  });

  it('confirms the email with the trimmed code and updates the session', async () => {
    await createComponent({ ...user, emailVerified: false });
    await requestCode();

    component.codeForm().value.set({ code: ' 042137 ' });
    submitForm();

    const request = await vi.waitFor(() => httpMock.expectOne(CONFIRMATION_URL));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ code: '042137' });

    request.flush(user);
    await vi.waitFor(() => expect(authService.user()?.emailVerified).toBe(true));
    await fixture.whenStable();

    expect(authService.accessToken()).toBe('token-1');
    expect(getElement().querySelector('.confirmation')).toBeNull();
    expect(getElement().querySelector('.status')?.textContent).toContain('Confirmed');
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Email is confirmed');
  });

  it('keeps the form with the typed code when the code is rejected', async () => {
    await createComponent({ ...user, emailVerified: false });
    await requestCode();

    component.codeForm().value.set({ code: '042137' });
    submitForm();

    (await vi.waitFor(() => httpMock.expectOne(CONFIRMATION_URL))).flush(
      { message: 'The code is invalid or expired' },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => expect(component.codeForm().submitting()).toBe(false));

    expect(component.codeForm().value()).toEqual({ code: '042137' });
    expect(authService.user()?.emailVerified).toBe(false);
    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
  });

  it.each(['', '12345', '1234567', '12345a'])('does not send the code "%s"', async (code) => {
    await createComponent({ ...user, emailVerified: false });
    await requestCode();

    component.codeForm().value.set({ code });
    submitForm();
    await fixture.whenStable();

    httpMock.expectNone(CONFIRMATION_URL);
  });

  it('shows the email as confirmed when the code is sent after another tab confirmed it', async () => {
    await createComponent({ ...user, emailVerified: false });
    await requestCode();

    component.codeForm().value.set({ code: '042137' });
    submitForm();

    (await vi.waitFor(() => httpMock.expectOne(CONFIRMATION_URL))).flush(
      { message: 'Email is already confirmed' },
      { status: 409, statusText: 'Conflict' },
    );
    (await vi.waitFor(() => httpMock.expectOne('/api/auth/refresh'))).flush({
      accessToken: 'token-2',
      user,
    });
    await vi.waitFor(() => expect(authService.user()?.emailVerified).toBe(true));
    await fixture.whenStable();

    expect(getElement().querySelector('.confirmation')).toBeNull();
    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
  });

  it('sends the confirmation code again and clears the typed one', async () => {
    await createComponent({ ...user, emailVerified: false });
    await requestCode();

    component.codeForm().value.set({ code: '042137' });
    getSendButton()?.click();
    await fixture.whenStable();

    const request = httpMock.expectOne(VERIFICATION_URL);

    expect(request.request.method).toBe('POST');
    expect(getSendButton()?.disabled).toBe(true);

    request.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith(
      'The code is sent, check your inbox',
    );
    expect(component.codeForm().value()).toEqual({ code: '' });
    expect(getSendButton()?.disabled).toBe(false);
  });

  it('asks for the code that was sent less than 2 minutes ago, for example before a reload', async () => {
    await createComponent({ ...user, emailVerified: false });

    getSendButton()?.click();

    httpMock
      .expectOne(VERIFICATION_URL)
      .flush({ message: 'Wait 2 minutes' }, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
    expect(getElement().querySelector('.confirmation input')).not.toBeNull();
    expect(getSendButton()?.textContent?.trim()).toBe('Send again');
    expect(getSendButton()?.disabled).toBe(false);
  });

  it('shows the email as confirmed when it was confirmed in another tab', async () => {
    await createComponent({ ...user, emailVerified: false });

    getSendButton()?.click();

    httpMock
      .expectOne(VERIFICATION_URL)
      .flush({ message: 'Email is already confirmed' }, { status: 409, statusText: 'Conflict' });
    httpMock.expectOne('/api/auth/refresh').flush({ accessToken: 'token-2', user });
    await fixture.whenStable();

    expect(getElement().querySelector('.confirmation')).toBeNull();
    expect(getElement().querySelector('.status')?.textContent).toContain('Confirmed');
    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
  });
});
