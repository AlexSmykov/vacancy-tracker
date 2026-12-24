import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ServiceUnavailableException } from '@nestjs/common';
import {
  HealthStatusType,
  MINUTE_MS,
  SERVICE_CODES,
  toServiceHeartbeatKey,
} from '@vacancy-tracker/core';
import { HEALTH_OUTBOX_MAX_AGE_MS } from './health.const';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const HEARTBEAT_KEY = toServiceHeartbeatKey(SERVICE_CODES.notifications);

const OK_STATUS: HealthStatusType = {
  status: 'ok',
  database: 'ok',
  outbox: 'ok',
  services: [{ name: 'notifications', heartbeat: 'ok' }],
};

describe('HealthController', () => {
  let controller: HealthController;
  const prisma = { $queryRaw: jest.fn(), outboxEvent: { findFirst: jest.fn() } };
  const redis = { get: jest.fn() };

  function setRedis(values: Record<string, unknown>): void {
    redis.get.mockImplementation(async (key: string) => values[key] ?? null);
  }

  async function getError(): Promise<ServiceUnavailableException> {
    return controller.getStatus().then(
      () => {
        throw new Error('getStatus did not throw');
      },
      (error) => error,
    );
  }

  beforeEach(async () => {
    jest.resetAllMocks();

    prisma.$queryRaw.mockResolvedValue([]);
    prisma.outboxEvent.findFirst.mockResolvedValue(null);
    setRedis({ [HEARTBEAT_KEY]: 1 });

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns ok when the database responds, nothing is stuck and the services are alive', async () => {
    await expect(controller.getStatus()).resolves.toEqual(OK_STATUS);
  });

  it('reports every service of the list', async () => {
    const status = await controller.getStatus();

    expect(status.services.map((service) => service.name)).toEqual(Object.values(SERVICE_CODES));
  });

  it('reads the heartbeat of a service by its name', async () => {
    await controller.getStatus();

    expect(redis.get).toHaveBeenCalledTimes(1);
    expect(redis.get).toHaveBeenCalledWith('services:notifications:heartbeat');
  });

  it('looks for an unsent outbox event older than 5 minutes', async () => {
    jest.useFakeTimers({ now: NOW });

    await controller.getStatus();

    expect(HEALTH_OUTBOX_MAX_AGE_MS).toBe(5 * MINUTE_MS);
    expect(prisma.outboxEvent.findFirst).toHaveBeenCalledWith({
      where: { sentAt: null, createdAt: { lt: new Date('2026-12-24T11:55:00.000Z') } },
      select: { id: true },
    });
  });

  it('throws 503 with the database and outbox parts when the database is unavailable', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    prisma.outboxEvent.findFirst.mockRejectedValue(new Error('connection refused'));

    const error = await getError();

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.getResponse()).toEqual({
      ...OK_STATUS,
      status: 'error',
      database: 'error',
      outbox: 'error',
    });
  });

  it('throws 503 with the outbox part when an old event is not sent', async () => {
    prisma.outboxEvent.findFirst.mockResolvedValue({ id: 'event-id' });

    const error = await getError();

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.getResponse()).toEqual({ ...OK_STATUS, status: 'error', outbox: 'error' });
  });

  it('throws 503 with the heartbeat of the service when it is silent', async () => {
    setRedis({});

    const error = await getError();

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.getResponse()).toEqual({
      ...OK_STATUS,
      status: 'error',
      services: [{ name: 'notifications', heartbeat: 'error' }],
    });
  });
});
