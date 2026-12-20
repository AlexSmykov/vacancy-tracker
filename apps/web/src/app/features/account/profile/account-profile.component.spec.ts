import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationService } from '../../../core/services/notification.service';
import { signInForTesting } from './account-profile-testing.utils';
import AccountProfileComponent from './account-profile.component';

describe('AccountProfileComponent', () => {
  let fixture: ComponentFixture<AccountProfileComponent>;
  let httpMock: HttpTestingController;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountProfileComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificationService, useValue: { showSuccess: vi.fn(), showError: vi.fn() } },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    await signInForTesting();

    fixture = TestBed.createComponent(AccountProfileComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows the cards of the profile in order', () => {
    const headings = [...getElement().querySelectorAll('vt-card .heading')].map((heading) =>
      heading.textContent?.trim(),
    );

    expect(headings).toEqual(['Email', 'Name', 'Password', 'Email notifications']);
  });

  it('loads nothing by itself', () => {
    httpMock.expectNone(() => true);
  });
});
