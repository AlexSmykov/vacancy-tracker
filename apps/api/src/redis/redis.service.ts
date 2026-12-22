import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createClient } from 'redis';
import { REDIS_TTL_SECONDS } from './redis.const';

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

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);

      return value ? JSON.parse(value) : null;
    } catch (error) {
      this.logCommandError('get', key, error);

      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    try {
      await this.client.set(key, JSON.stringify(value), {
        expiration: { type: 'EX', value: REDIS_TTL_SECONDS },
      });
    } catch (error) {
      this.logCommandError('set', key, error);
    }
  }

  async increment(key: string): Promise<void> {
    try {
      await this.client.incr(key);
    } catch (error) {
      this.logCommandError('increment', key, error);
    }
  }

  async incrementExpiring(key: string, ttlSeconds: number): Promise<number | null> {
    try {
      const [value] = await this.client.multi().incr(key).expire(key, ttlSeconds, 'NX').exec();

      return Number(value);
    } catch (error) {
      this.logCommandError('incrementExpiring', key, error);

      return null;
    }
  }

  private logCommandError(command: string, key: string, error: unknown): void {
    if (this.isOffline) {
      return;
    }

    this.logger.warn(`Redis ${command} failed for ${key}: ${error}`);
  }
}
