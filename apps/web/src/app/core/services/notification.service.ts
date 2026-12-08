import { inject, Service } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

const CLOSE_LABEL = 'Close';
const ERROR_PANEL_CLASS = 'error-notification';
const SUCCESS_DURATION_MS = 4000;

@Service({ autoProvided: true })
export class NotificationService {
  readonly #snackBar = inject(MatSnackBar);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.#snackBar.dismiss());
  }

  showSuccess(message: string): void {
    this.#snackBar.open(message, undefined, {
      horizontalPosition: 'end',
      verticalPosition: 'top',
      duration: SUCCESS_DURATION_MS,
    });
  }

  showError(message: string): void {
    this.#snackBar.open(message, CLOSE_LABEL, {
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: ERROR_PANEL_CLASS,
    });
  }
}
