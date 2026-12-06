import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { SKIP_ERROR_NOTIFICATION } from '../constants/http-context.const';
import { NotificationService } from '../services/notification.service';
import { getHttpErrorMessage } from '../utils/http-error.utils';

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.context.get(SKIP_ERROR_NOTIFICATION)) {
    return next(request);
  }

  const notificationService = inject(NotificationService);

  return next(request).pipe(
    catchError((error: unknown) => {
      notificationService.showError(getHttpErrorMessage(error));

      return throwError(() => error);
    }),
  );
};
