export type KafkaMessage = {
  key: string;
  value: string;
};

export type KafkaMessageHandler = (message: KafkaMessage, attempt: number) => Promise<void>;

export type KafkaMessageFailure = {
  offset: string;
  count: number;
};
