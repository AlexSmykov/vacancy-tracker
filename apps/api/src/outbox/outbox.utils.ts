import { KafkaMessage } from '../kafka/kafka.type';
import { OutboxEvent } from '../generated/prisma/client';

const APPLICATION_PREFIX = 'application';
const USER_PREFIX = 'user';

export function toKafkaMessage(outboxEvent: OutboxEvent): KafkaMessage {
  const { applicationId, userId } = outboxEvent.payload as {
    applicationId?: string;
    userId: string;
  };

  return {
    key: applicationId ? `${APPLICATION_PREFIX}-${applicationId}` : `${USER_PREFIX}-${userId}`,
    value: JSON.stringify({
      id: outboxEvent.id,
      type: outboxEvent.type,
      payload: outboxEvent.payload,
      createdAt: outboxEvent.createdAt.getTime(),
    }),
  };
}
