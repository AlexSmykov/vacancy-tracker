import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import ForgotPasswordComponent from './forgot-password.component';

const URL = '/api/auth/password-reset/request';

describe('ForgotPasswordComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let component: ForgotPasswordComponent;
  let httpMock: HttpTestingController;
  let router: Router;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  async function waitForSubmitEnd(): Promise<void> {
    await vi.waitFor(() => expect(component.form().submitting()).toBe(false));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPasswordComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPasswordComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('does not send a request without an email', async () => {
    submitForm();
    await fixture.whenStable();

    httpMock.expectNone(URL);
    expect(getElement().querySelector('mat-error')?.textContent?.trim()).toBe('Email is required');
  });

  it('asks for the code and opens the page for it with the email', async () => {
    component.form().value.set({ email: 'user@example.com' });
    submitForm();

    const request = await vi.waitFor(() => httpMock.expectOne(URL));

    expect(request.request.body).toEqual({ email: 'user@example.com' });

    request.flush(null, { status: 204, statusText: 'No Content' });
    await waitForSubmitEnd();

    expect(router.navigate).toHaveBeenCalledWith(['/', 'auth', 'reset-password'], {
      state: { email: 'user@example.com' },
    });
  });

  it('keeps the email out of the address of the next page', async () => {
    component.form().value.set({ email: 'user@example.com' });
    submitForm();

    (await vi.waitFor(() => httpMock.expectOne(URL))).flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await waitForSubmitEnd();

    expect(JSON.stringify(vi.mocked(router.navigate).mock.calls[0][0])).not.toContain('user@');
  });

  it('stays on the page when the request fails', async () => {
    component.form().value.set({ email: 'user@example.com' });
    submitForm();

    (await vi.waitFor(() => httpMock.expectOne(URL))).flush(null, {
      status: 500,
      statusText: 'Server Error',
    });
    await waitForSubmitEnd();

    expect(router.navigate).not.toHaveBeenCalled();
    expect(getElement().querySelector('form')).not.toBeNull();
  });
});
