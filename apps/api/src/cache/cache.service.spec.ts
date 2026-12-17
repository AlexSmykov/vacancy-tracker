import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from '../redis/redis.service';
import { CACHE_VALUES_KEYS } from './cache.const';
import { CacheService } from './cache.service';

const KEY = CACHE_VALUES_KEYS.dashboard;
const USER_ID = 'user-id';
const OTHER_USER_ID = 'other-user-id';
const PARAMS = { filters: [], timeZone: 'UTC' };

describe('CacheService', () => {
  let cacheService: CacheService;
  let values: Map<string, string>;

  const buildId = process.env.BUILD_ID;
  const compute = jest.fn();

  const redis = {
    get: jest.fn(),
    set: jest.fn(),
    increment: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    values = new Map();

    redis.get.mockImplementation(async (key: string) => JSON.parse(values.get(key) ?? 'null'));
    redis.set.mockImplementation(async (key: string, value: unknown) => {
      values.set(key, JSON.stringify(value));
    });
    redis.increment.mockImplementation(async (key: string) => {
      values.set(key, String(Number(values.get(key) ?? 0) + 1));
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [CacheService, { provide: RedisService, useValue: redis }],
    }).compile();

    cacheService = module.get<CacheService>(CacheService);
  });

  afterEach(() => {
    if (buildId === undefined) {
      delete process.env.BUILD_ID;
    } else {
      process.env.BUILD_ID = buildId;
    }
  });

  describe('remember', () => {
    it('computes the value once and then takes it from the cache', async () => {
      compute.mockResolvedValue({ total: 5 });

      const first = await cacheService.remember(KEY, USER_ID, PARAMS, compute);
      const second = await cacheService.remember(KEY, USER_ID, PARAMS, compute);

      expect(first).toEqual({ total: 5 });
      expect(second).toEqual({ total: 5 });
      expect(compute).toHaveBeenCalledTimes(1);
    });

    it('takes zero and an empty list from the cache too', async () => {
      compute.mockResolvedValueOnce(0).mockResolvedValueOnce([]);

      await cacheService.remember(KEY, USER_ID, { id: 1 }, compute);
      await cacheService.remember(KEY, USER_ID, { id: 2 }, compute);

      await expect(cacheService.remember(KEY, USER_ID, { id: 1 }, compute)).resolves.toBe(0);
      await expect(cacheService.remember(KEY, USER_ID, { id: 2 }, compute)).resolves.toEqual([]);
      expect(compute).toHaveBeenCalledTimes(2);
    });

    it('computes the value again for other params', async () => {
      compute.mockResolvedValueOnce('UTC').mockResolvedValueOnce('Berlin');

      await cacheService.remember(KEY, USER_ID, { timeZone: 'UTC' }, compute);

      await expect(
        cacheService.remember(KEY, USER_ID, { timeZone: 'Europe/Berlin' }, compute),
      ).resolves.toBe('Berlin');
    });

    it('takes the value from the cache whatever the order of the params is', async () => {
      compute.mockResolvedValue('value');

      await cacheService.remember(KEY, USER_ID, { a: 1, codes: ['x', 'y'] }, compute);
      await cacheService.remember(KEY, USER_ID, { codes: ['y', 'x'], a: 1 }, compute);

      expect(compute).toHaveBeenCalledTimes(1);
    });

    it('does not show the value of one user to another', async () => {
      compute.mockResolvedValueOnce('first').mockResolvedValueOnce('second');

      await cacheService.remember(KEY, USER_ID, PARAMS, compute);

      await expect(cacheService.remember(KEY, OTHER_USER_ID, PARAMS, compute)).resolves.toBe(
        'second',
      );
    });

    it('does not let the params replace the user', async () => {
      compute.mockResolvedValueOnce('other').mockResolvedValueOnce('own');

      await cacheService.remember(KEY, OTHER_USER_ID, PARAMS, compute);

      await expect(
        cacheService.remember(KEY, USER_ID, { ...PARAMS, userId: OTHER_USER_ID }, compute),
      ).resolves.toBe('own');
    });

    it('keeps the common value apart from the values of the users', async () => {
      compute.mockResolvedValueOnce('common').mockResolvedValueOnce('own');

      await cacheService.remember(KEY, null, PARAMS, compute);

      await expect(cacheService.remember(KEY, null, PARAMS, compute)).resolves.toBe('common');
      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).resolves.toBe('own');
    });

    it('does not use the values of another build', async () => {
      compute.mockResolvedValueOnce('old').mockResolvedValueOnce('new');

      process.env.BUILD_ID = 'old-build';
      await cacheService.remember(KEY, USER_ID, PARAMS, compute);

      process.env.BUILD_ID = 'new-build';

      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).resolves.toBe('new');
    });

    it('passes the error and stores nothing when the value can not be computed', async () => {
      const error = new Error('Connection lost');

      compute.mockRejectedValue(error);

      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).rejects.toBe(error);
      expect(redis.set).not.toHaveBeenCalled();
    });

    it('computes the value every time while Redis is unavailable', async () => {
      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue(undefined);
      compute.mockResolvedValueOnce(1).mockResolvedValueOnce(2);

      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).resolves.toBe(1);
      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).resolves.toBe(2);
    });
  });

  describe('invalidate', () => {
    it('makes the value be computed again', async () => {
      compute.mockResolvedValueOnce('old').mockResolvedValueOnce('new');

      await cacheService.remember(KEY, USER_ID, PARAMS, compute);
      await cacheService.invalidate(KEY, USER_ID);

      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).resolves.toBe('new');
    });

    it('does not touch the values of other users', async () => {
      compute.mockResolvedValue('value');

      await cacheService.remember(KEY, OTHER_USER_ID, PARAMS, compute);
      await cacheService.invalidate(KEY, USER_ID);
      await cacheService.remember(KEY, OTHER_USER_ID, PARAMS, compute);

      expect(compute).toHaveBeenCalledTimes(1);
    });

    it('does not keep a value that became old while it was being computed', async () => {
      await cacheService.remember(KEY, USER_ID, PARAMS, async () => {
        await cacheService.invalidate(KEY, USER_ID);

        return 'old';
      });
      compute.mockResolvedValue('new');

      await expect(cacheService.remember(KEY, USER_ID, PARAMS, compute)).resolves.toBe('new');
    });
  });
});
