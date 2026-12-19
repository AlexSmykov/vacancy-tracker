export type KafkaMessage = {
  key: string;
  value: string;
};

export type KafkaMessageHandler = (message: KafkaMessage) => Promise<void>;
