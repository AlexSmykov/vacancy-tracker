import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthSessionDto } from '@vacancy-tracker/core';
import LoginComponent from './login.component';

const credentials = { email: 'user@example.com', password: 'secret-password' };

const session: AuthSessionDto = {
  accessToken: 'token-1',
  user: {
    id: 'user-1',
    email: 'user@example.com',
    firstName: null,
    lastName: null,
    emailVerified: true,
    emailNotifications: false,
  },
};

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let httpMock: HttpTestingController;
  let router: Router;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  function waitForLoginRequest(): Promise<TestRequest> {
    return vi.waitFor(() => httpMock.expectOne('/api/auth/login'));
  }

  async function waitForSubmitEnd(): Promise<void> {
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows the field errors and does not send a request while the form is invalid', async () => {
    submitForm();
    await fixture.whenStable();

    const errors = Array.from(getElement().querySelectorAll('mat-error'), (item) =>
      item.textContent?.trim(),
    );

    httpMock.expectNone('/api/auth/login');
    expect(errors).toEqual(['Email is required', 'Password is required']);
  });

  it('rejects a malformed email', () => {
    component.form().value.set({ email: 'not-an-email', password: 'secret-password' });

    expect(component.form.email().errors()[0]?.message).toBe('Enter a valid email');
  });

  it('signs in and opens the home page', async () => {
    component.form().value.set(credentials);
    submitForm();

    const request = await waitForLoginRequest();

    expect(request.request.body).toEqual(credentials);
    expect(component.form().submitting()).toBe(true);

    request.flush(session);
    await waitForSubmitEnd();

    expect(router.navigate).toHaveBeenCalledWith(['/']);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('returns to the requested page after sign in', async () => {
    fixture.componentRef.setInput('returnUrl', '/application/list?page=2');
    component.form().value.set(credentials);
    submitForm();

    (await waitForLoginRequest()).flush(session);
    await waitForSubmitEnd();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/application/list?page=2');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('stays on the page when the credentials are rejected', async () => {
    component.form().value.set(credentials);
    submitForm();

    (await waitForLoginRequest()).flush(
      { message: 'Invalid email or password' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await waitForSubmitEnd();

    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
