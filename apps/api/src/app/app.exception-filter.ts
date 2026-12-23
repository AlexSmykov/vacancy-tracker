import { ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import * as Sentry from '@sentry/node';

@Catch()
export class AppExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(AppExceptionFilter.name);

  override catch(exception: unknown, host: ArgumentsHost): void {
    const isUnexpected = !(exception instanceof HttpException) && !this.isHttpError(exception);

    if (isUnexpected) {
      Sentry.captureException(exception);
    }

    if (host.getType() === 'http') {
      super.catch(exception, host);

      return;
    }

    if (isUnexpected) {
      this.logger.error(exception);
    }

    throw exception;
  }
}
