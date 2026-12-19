import { Injectable, Logger } from '@nestjs/common';
import { MAIL_TIMEOUT_MS, RESEND_API_URL } from './mail.const';
import { MailProviderError } from './mail.error';
import { MailMessage } from './mail.type';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async send({ to, subject, text, idempotencyKey }: MailMessage): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
      this.logger.log(
        `Mail is not sent, RESEND_API_KEY is empty\nTo: ${to}\n${subject}\n\n${text}`,
      );

      return;
    }

    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
      signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new MailProviderError(response.status, await response.text());
    }
  }
}
