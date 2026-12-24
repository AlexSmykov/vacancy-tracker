import { ArgumentsHost, HttpServer, HttpStatus, Logger, NotFoundException } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { AppExceptionFilter } from './app.exception-filter';

jest.mock('@sentry/node', () => ({ captureException: jest.fn() }));

describe('AppExceptionFilter', () => {
  const reply = jest.fn();
  const applicationRef = { isHeadersSent: () => false, reply } as unknown as HttpServer;
  const httpHost = { getType: () => 'http', getArgByIndex: () => ({}) } as unknown as ArgumentsHost;
  const mcpHost = { getType: () => 'mcp' } as unknown as ArgumentsHost;
  const filter = new AppExceptionFilter(applicationRef);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  it('reports an unexpected error and answers 500', () => {
    const error = new Error('boom');

    filter.catch(error, httpHost);

    expect(Sentry.captureException).toHaveBeenCalledWith(error);
    expect(reply).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ statusCode: HttpStatus.INTERNAL_SERVER_ERROR }),
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  });

  it('does not report an http exception', () => {
    filter.catch(new NotFoundException(), httpHost);

    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith(expect.anything(), expect.anything(), HttpStatus.NOT_FOUND);
  });

  it('reports an unexpected error outside http and rethrows it', () => {
    const error = new Error('boom');

    expect(() => filter.catch(error, mcpHost)).toThrow(error);
    expect(Sentry.captureException).toHaveBeenCalledWith(error);
  });

  it('rethrows an http exception outside http without reporting', () => {
    const error = new NotFoundException();

    expect(() => filter.catch(error, mcpHost)).toThrow(error);
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});
