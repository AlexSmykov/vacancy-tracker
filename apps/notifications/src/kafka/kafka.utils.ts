import { KAFKA_HANDLER_RETRY_DELAY_MS, KAFKA_HANDLER_RETRY_MAX_DELAY_MS } from './kafka.const';

export function toRetryDelay(failureCount: number): number {
  return Math.min(
    KAFKA_HANDLER_RETRY_DELAY_MS * 2 ** (failureCount - 1),
    KAFKA_HANDLER_RETRY_MAX_DELAY_MS,
  );
}
