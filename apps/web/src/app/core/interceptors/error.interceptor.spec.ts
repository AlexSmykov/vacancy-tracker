import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { SKIP_ERROR_NOTIFICATION } from '../constants/http-context.const';
import { NotificationService } from '../services/notification.service';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let showError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    showError = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: { showError } },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows the backend message and passes the error on', async () => {
    const result = firstValueFrom(httpClient.post('/api/auth/login', {}));

    httpMock
      .expectOne('/api/auth/login')
      .flush({ message: 'Invalid email or password' }, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(showError).toHaveBeenCalledWith('Invalid email or password');
  });

  it('stays silent for successful requests', async () => {
    const result = firstValueFrom(httpClient.get('/api/health'));

    httpMock.expectOne('/api/health').flush({ status: 'ok' });
    await result;

    expect(showError).not.toHaveBeenCalled();
  });

  it('stays silent for requests that opt out', async () => {
    const context = new HttpContext().set(SKIP_ERROR_NOTIFICATION, true);
    const result = firstValueFrom(httpClient.post('/api/auth/refresh', null, { context }));

    httpMock
      .expectOne('/api/auth/refresh')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(showError).not.toHaveBeenCalled();
  });
});
