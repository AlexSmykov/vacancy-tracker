import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthSessionDto } from '@vacancy-tracker/core';
import RegisterComponent from './register.component';

const session: AuthSessionDto = {
  accessToken: 'token-1',
  user: {
    id: 'user-1',
    email: 'user@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    emailVerified: false,
    emailNotifications: false,
  },
};

const validForm = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'user@example.com',
  password: 'secret-password',
  passwordConfirmation: 'secret-password',
};

describe('RegisterComponent', () => {
  let fixture: ComponentFixture<RegisterComponent>;
  let component: RegisterComponent;
  let httpMock: HttpTestingController;
  let router: Router;

  function submitForm(): void {
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));
  }

  function waitForRegisterRequest(): Promise<TestRequest> {
    return vi.waitFor(() => httpMock.expectOne('/api/auth/register'));
  }

  async function waitForSubmitEnd(): Promise<void> {
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('accepts a correctly filled form', () => {
    component.form().value.set(validForm);

    expect(component.form().valid()).toBe(true);
  });

  it('rejects a name that contains only spaces', () => {
    component.form().value.set({ ...validForm, firstName: '   ', lastName: '   ' });

    expect(component.form.firstName().errors()[0]?.message).toBe('First name is required');
    expect(component.form.lastName().errors()[0]?.message).toBe('Last name is required');
  });

  it('rejects a name that is too long', () => {
    component.form().value.set({ ...validForm, firstName: 'a'.repeat(101) });

    expect(component.form.firstName().errors()[0]?.message).toBe('Use at most 100 characters');
  });

  it('rejects a short password', () => {
    component.form().value.set({ ...validForm, password: 'short', passwordConfirmation: 'short' });

    expect(component.form.password().errors()[0]?.message).toBe('Use at least 8 characters');
  });

  it('rejects a confirmation that differs from the password', () => {
    component.form().value.set({ ...validForm, passwordConfirmation: 'other-password' });

    expect(component.form.passwordConfirmation().errors()[0]?.message).toBe(
      'Passwords do not match',
    );
  });

  it('rechecks the confirmation when the password changes', () => {
    component.form().value.set(validForm);

    component.form.password().value.set('another-password');

    expect(component.form.passwordConfirmation().invalid()).toBe(true);
  });

  it('does not send a request while the form is invalid', async () => {
    submitForm();
    await fixture.whenStable();

    httpMock.expectNone('/api/auth/register');
  });

  it('creates an account with trimmed names and without the confirmation', async () => {
    component.form().value.set({ ...validForm, firstName: '  Ada ', lastName: ' Lovelace  ' });
    submitForm();

    const request = await waitForRegisterRequest();

    expect(request.request.body).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'user@example.com',
      password: 'secret-password',
    });

    request.flush(session);
    await waitForSubmitEnd();

    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('stays on the page when the email is already taken', async () => {
    component.form().value.set(validForm);
    submitForm();

    (await waitForRegisterRequest()).flush(
      { message: 'User with this email already exists' },
      { status: 409, statusText: 'Conflict' },
    );
    await waitForSubmitEnd();

    expect(router.navigate).not.toHaveBeenCalled();
  });
});
