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
import { AccountProfileNameCardComponent } from './account-profile-name-card.component';

const PROFILE_URL = '/api/account/profile';

describe('AccountProfileNameCardComponent', () => {
  let fixture: ComponentFixture<AccountProfileNameCardComponent>;
  let component: AccountProfileNameCardComponent;
  let httpMock: HttpTestingController;
  let authService: AuthService;

  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  async function createComponent(currentUser: AuthUserDto = user): Promise<void> {
    await signInForTesting(currentUser);

    fixture = TestBed.createComponent(AccountProfileNameCardComponent);
    component = fixture.componentInstance;

    await fixture.whenStable();
  }

  beforeEach(async () => {
    notificationServiceMock.showSuccess.mockClear();

    await TestBed.configureTestingModule({
      imports: [AccountProfileNameCardComponent],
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

  it('fills the name form from the session', async () => {
    await createComponent();

    expect(component.form().value()).toEqual({ firstName: 'Ada', lastName: 'Lovelace' });
  });

  it('saves the trimmed name and updates the session', async () => {
    await createComponent();

    component.form().value.set({ firstName: '  Grace ', lastName: 'Hopper' });
    submitForm();

    const request = await vi.waitFor(() => httpMock.expectOne(PROFILE_URL));

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ firstName: 'Grace', lastName: 'Hopper' });

    request.flush({ ...user, firstName: 'Grace', lastName: 'Hopper' });
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));

    expect(authService.user()?.firstName).toBe('Grace');
    expect(authService.accessToken()).toBe('token-1');
    expect(component.form().value()).toEqual({ firstName: 'Grace', lastName: 'Hopper' });
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Name is saved');
  });

  it('does not save a blank name', async () => {
    await createComponent();

    component.form().value.set({ firstName: '   ', lastName: 'Hopper' });
    submitForm();
    await fixture.whenStable();

    httpMock.expectNone(PROFILE_URL);
    expect(component.form.firstName().errors()[0]?.message).toBe('First name is required');
  });
});
