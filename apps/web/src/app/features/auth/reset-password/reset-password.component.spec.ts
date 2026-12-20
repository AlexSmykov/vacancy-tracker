import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationService } from '../../../core/services/notification.service';
import ResetPasswordComponent from './reset-password.component';

const URL = '/api/auth/password-reset/confirm';
const value = {
  email: 'user@example.com',
  code: '042137',
  password: 'new-secret-password',
  passwordConfirmation: 'new-secret-password',
};

describe('ResetPasswordComponent', () => {
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let component: ResetPasswordComponent;
  let httpMock: HttpTestingController;
  let router: Router;

  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  async function waitForSubmitEnd(): Promise<void> {
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));
  }

  async function createComponent(state: unknown = null): Promise<void> {
    vi.spyOn(TestBed.inject(Location), 'getState').mockReturnValue(state);

    fixture = TestBed.createComponent(ResetPasswordComponent);
    component = fixture.componentInstance;

    await fixture.whenStable();
  }

  beforeEach(async () => {
    notificationServiceMock.showSuccess.mockClear();

    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('takes the email from the page that sent the code', async () => {
    await createComponent({ email: 'user@example.com', navigationId: 2 });

    expect(component.form.email().value()).toBe('user@example.com');
  });

  it.each([[null], [{ navigationId: 1 }], [{ email: 42 }]])(
    'asks for the email when the page is opened with the state %j',
    async (state) => {
      await createComponent(state);

      expect(component.form.email().value()).toBe('');
    },
  );

  it('tells how long the code is and how long it works', async () => {
    await createComponent();

    expect(getElement().querySelector('.text')?.textContent).toContain('6-digit code');
    expect(getElement().querySelector('.text')?.textContent).toContain('15 minutes');
  });

  it('lets the browser offer the code from the email', async () => {
    await createComponent();

    const input = getElement().querySelector('input[autocomplete="one-time-code"]');

    expect(input?.getAttribute('inputmode')).toBe('numeric');
  });

  it('offers to ask for a new code', async () => {
    await createComponent();

    expect(getElement().querySelector('a')?.getAttribute('href')).toBe('/auth/forgot-password');
  });

  it.each([['04213'], ['0421370'], ['04213a'], ['']])(
    'does not send a request with the code "%s"',
    async (code) => {
      await createComponent();

      component.form().value.set({ ...value, code });
      submitForm();
      await fixture.whenStable();

      httpMock.expectNone(URL);
      expect(component.form.code().errors().length).toBeGreaterThan(0);
    },
  );

  it('does not send a request while the passwords differ', async () => {
    await createComponent();

    component.form().value.set({ ...value, passwordConfirmation: 'another-password' });
    submitForm();
    await fixture.whenStable();

    httpMock.expectNone(URL);
    expect(component.form.passwordConfirmation().errors()[0]?.message).toBe(
      'Passwords do not match',
    );
  });

  it('saves the password with the email and the code and opens the login page', async () => {
    await createComponent();

    component.form().value.set({ ...value, code: ' 042137 ' });
    submitForm();

    const request = await vi.waitFor(() => httpMock.expectOne(URL));

    expect(request.request.body).toEqual({
      email: 'user@example.com',
      code: '042137',
      password: 'new-secret-password',
    });

    request.flush(null, { status: 204, statusText: 'No Content' });
    await waitForSubmitEnd();

    expect(router.navigate).toHaveBeenCalledWith(['/', 'auth', 'login']);
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith(
      'Password is changed. Sign in with the new one',
    );
  });

  it('stays on the page and keeps the form when the code is rejected', async () => {
    await createComponent();

    component.form().value.set(value);
    submitForm();

    (await vi.waitFor(() => httpMock.expectOne(URL))).flush(
      { message: 'The code is invalid or expired' },
      { status: 400, statusText: 'Bad Request' },
    );
    await waitForSubmitEnd();

    expect(router.navigate).not.toHaveBeenCalled();
    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
    expect(component.form().value()).toEqual(value);
  });
});
