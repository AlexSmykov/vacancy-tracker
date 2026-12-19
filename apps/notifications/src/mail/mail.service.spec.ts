import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { RESEND_API_URL } from './mail.const';
import { MailProviderError } from './mail.error';
import { MailService } from './mail.service';
import { MailMessage } from './mail.type';

const MESSAGE: MailMessage = {
  to: 'user@example.com',
  subject: 'Subject',
  text: 'Text',
  idempotencyKey: 'event-id',
};

describe('MailService', () => {
  let mailService: MailService;
  let fetchMock: jest.SpyInstance;
  let log: jest.SpyInstance;

  const apiKey = process.env.RESEND_API_KEY;
  const mailFrom = process.env.MAIL_FROM;

  beforeEach(async () => {
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    process.env.RESEND_API_KEY = 'test-key';
    process.env.MAIL_FROM = 'Vacancy Tracker <notifications@example.com>';

    const module: TestingModule = await Test.createTestingModule({
      providers: [MailService],
    }).compile();

    mailService = module.get<MailService>(MailService);
  });

  afterEach(() => {
    fetchMock.mockRestore();
    log.mockRestore();
    restoreEnv('RESEND_API_KEY', apiKey);
    restoreEnv('MAIL_FROM', mailFrom);
  });

  function restoreEnv(name: string, value: string | undefined): void {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }

  it('sends the mail to the provider', async () => {
    await mailService.send(MESSAGE);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, request] = fetchMock.mock.calls[0];

    expect(url).toBe(RESEND_API_URL);
    expect(request.method).toBe('POST');
    expect(JSON.parse(request.body)).toEqual({
      from: 'Vacancy Tracker <notifications@example.com>',
      to: 'user@example.com',
      subject: 'Subject',
      text: 'Text',
    });
  });

  it('passes the api key and the idempotency key in headers', async () => {
    await mailService.send(MESSAGE);

    const [, request] = fetchMock.mock.calls[0];

    expect(request.headers).toEqual({
      Authorization: 'Bearer test-key',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'event-id',
    });
  });

  it('fails when the provider answers with an error', async () => {
    fetchMock.mockResolvedValue(new Response('rate limit', { status: 429 }));

    await expect(mailService.send(MESSAGE)).rejects.toThrow('429');
  });

  it('tells the status and the answer of the provider in the error', async () => {
    fetchMock.mockResolvedValue(new Response('invalid address', { status: 422 }));

    const error = await mailService.send(MESSAGE).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(MailProviderError);
    expect(error).toMatchObject({ status: 422, body: 'invalid address' });
  });

  it('fails when the provider is unreachable', async () => {
    const error = new Error('fetch failed');
    fetchMock.mockRejectedValue(error);

    await expect(mailService.send(MESSAGE)).rejects.toBe(error);
  });

  it('writes the mail to the log instead of sending when the api key is empty', async () => {
    process.env.RESEND_API_KEY = '';

    await mailService.send(MESSAGE);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('user@example.com'));
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Subject'));
  });
});
