import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { sortObjectForCache } from './cache.utils';
import { CacheCode } from './cache.types';

@Injectable()
export class CacheService {
  constructor(private readonly redis: RedisService) {}

  async remember<T>(
    key: CacheCode,
    userId: string | null,
    params: unknown,
    compute: () => Promise<T>,
  ): Promise<T> {
    const userKey = this.userKey(key, userId);
    const buildId = process.env.BUILD_ID ?? 'local';
    const version = (await this.redis.get<number>(this.getVersionKey(userKey))) ?? 0;
    const paramString = JSON.stringify(sortObjectForCache(params));

    const fullKey = `${userKey}:${buildId}:${version}:${paramString}`;

    const cached = await this.redis.get<T>(fullKey);

    if (cached !== null) {
      return cached;
    }

    const value = await compute();
    await this.redis.set(fullKey, value);

    return value;
  }

  async invalidate(key: CacheCode, userId: string | null): Promise<void> {
    await this.redis.increment(this.getVersionKey(this.userKey(key, userId)));
  }

  private getVersionKey(key: string): string {
    return `${key}:version`;
  }

  private userKey(key: CacheCode, userId: string | null): string {
    return userId === null ? key : `${key}:${userId}`;
  }
}
