import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createClient } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private isOffline = false;

  private readonly client = createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
  });

  constructor() {
    this.client.on('error', (error: Error) => {
      if (this.isOffline) {
        return;
      }

      this.isOffline = true;
      this.logger.warn(`Redis is unavailable: ${error.message}`);
    });

    this.client.on('ready', () => {
      this.isOffline = false;
      this.logger.log('Redis is connected');
    });
  }

  onModuleInit() {
    this.client.connect().catch((error) => {
      this.logger.warn(error.message);
    });
  }

  onModuleDestroy() {
    this.client.destroy();
  }

  async exists(key: string): Promise<boolean> {
    return (await this.client.exists(key)) === 1;
  }

  async setWithTtl(key: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, '1', { expiration: { type: 'EX', value: ttlSeconds } });
  }
}
