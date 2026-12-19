export class MailProviderError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`Mail provider answered ${status}: ${body}`);
  }
}
