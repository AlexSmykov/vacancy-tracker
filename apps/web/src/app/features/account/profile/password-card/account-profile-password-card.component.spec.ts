import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthUserDto } from '@vacancy-tracker/core';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  ACCOUNT_PROFILE_TESTING_USER as user,
  signInForTesting,
} from '../account-profile-testing.utils';
import { AccountProfilePasswordCardComponent } from './account-profile-password-card.component';

const PASSWORD_URL = '/api/auth/password';

const passwords = {
  currentPassword: 'old-secret-password',
  newPassword: 'new-secret-password',
  passwordConfirmation: 'new-secret-password',
};

describe('AccountProfilePasswordCardComponent', () => {
  let fixture: ComponentFixture<AccountProfilePasswordCardComponent>;
  let component: AccountProfilePasswordCardComponent;
  let httpMock: HttpTestingController;

  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  async function createComponent(currentUser: AuthUserDto = user): Promise<void> {
    await signInForTesting(currentUser);

    fixture = TestBed.createComponent(AccountProfilePasswordCardComponent);
    component = fixture.componentInstance;

    await fixture.whenStable();
  }

  beforeEach(async () => {
    notificationServiceMock.showSuccess.mockClear();

    await TestBed.configureTestingModule({
      imports: [AccountProfilePasswordCardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('changes the password without sending the repeated one and clears the form', async () => {
    await createComponent();

    component.form().value.set(passwords);
    submitForm();

    const request = await vi.waitFor(() => httpMock.expectOne(PASSWORD_URL));

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      currentPassword: 'old-secret-password',
      newPassword: 'new-secret-password',
    });

    request.flush(null, { status: 204, statusText: 'No Content' });
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));

    expect(component.form().value()).toEqual({
      currentPassword: '',
      newPassword: '',
      passwordConfirmation: '',
    });
    expect(component.form().touched()).toBe(false);
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Password is changed');
  });

  it('keeps the typed passwords when the current one is rejected', async () => {
    await createComponent();

    component.form().value.set(passwords);
    submitForm();

    (await vi.waitFor(() => httpMock.expectOne(PASSWORD_URL))).flush(
      { message: 'Current password is incorrect' },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));

    expect(component.form().value()).toEqual(passwords);
    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
  });

  it('does not change the password while the new ones differ', async () => {
    await createComponent();

    component.form().value.set({ ...passwords, passwordConfirmation: 'another-password' });
    submitForm();
    await fixture.whenStable();

    httpMock.expectNone(PASSWORD_URL);
  });
});
