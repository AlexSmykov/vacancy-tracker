import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router } from '@angular/router';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let snackBar: { open: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    snackBar = { open: vi.fn(), dismiss: vi.fn() };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: MatSnackBar, useValue: snackBar }],
    });

    service = TestBed.inject(NotificationService);
  });

  it('opens an error that stays until it is closed', () => {
    service.showError('Invalid email or password');

    expect(snackBar.open).toHaveBeenCalledWith('Invalid email or password', 'Close', {
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: 'error-notification',
    });
  });

  it('opens a success message that closes by itself', () => {
    service.showSuccess('Application saved');

    expect(snackBar.open).toHaveBeenCalledWith('Application saved', undefined, {
      horizontalPosition: 'end',
      verticalPosition: 'top',
      duration: 4000,
    });
  });

  it('removes the notification after navigation', async () => {
    await TestBed.inject(Router).navigateByUrl('/');

    expect(snackBar.dismiss).toHaveBeenCalled();
  });
});
