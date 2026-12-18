import { KafkaMessage } from '../kafka/kafka.type';
import { OutboxEvent } from '../generated/prisma/client';

const APPLICATION_PREFIX = 'application';

export function toKafkaMessage(outboxEvent: OutboxEvent): KafkaMessage {
  const { applicationId } = outboxEvent.payload as { applicationId: string };

  return {
    key: `${APPLICATION_PREFIX}-${applicationId}`,
    value: JSON.stringify({
      id: outboxEvent.id,
      type: outboxEvent.type,
      payload: outboxEvent.payload,
      createdAt: outboxEvent.createdAt.getTime(),
    }),
  };
}
