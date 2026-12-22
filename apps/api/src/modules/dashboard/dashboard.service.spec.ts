import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  APPLICATION_STATUS_CODES,
  DASHBOARD_FILTER_FIELD_CODES,
  DashboardRequestDto,
  FILTER_TYPE_CODES,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { CacheService } from '../../cache/cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { DASHBOARD_SELECT } from './dashboard.const';
import { DashboardService } from './dashboard.service';
import { DashboardApplication } from './dashboard.type';

const NOW = new Date('2026-12-16T12:00:00.000Z');
const USER_ID = 'user-id';
const ALL: DashboardRequestDto = { filters: [], timeZone: 'UTC' };

const application: DashboardApplication = {
  id: 'application-id',
  position: 'Frontend developer',
  status: APPLICATION_STATUS_CODES.applied,
  createdAt: new Date('2026-11-01T10:00:00.000Z'),
  company: { name: 'Acme' },
  source: { code: SOURCE_CODES.linkedin },
  rejectReason: null,
  statusHistories: [
    { toStatus: APPLICATION_STATUS_CODES.found, createdAt: new Date('2026-11-01T10:00:00.000Z') },
    { toStatus: APPLICATION_STATUS_CODES.applied, createdAt: new Date('2026-11-02T10:00:00.000Z') },
  ],
};

describe('DashboardService', () => {
  let dashboardService: DashboardService;

  const prisma = {
    application: {
      findMany: jest.fn(),
    },
  };

  const redis = {
    get: async () => null,
    set: async () => undefined,
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        CacheService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    dashboardService = module.get<DashboardService>(DashboardService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reads only the applications of the user and only the fields it needs', async () => {
    prisma.application.findMany.mockResolvedValue([]);

    await dashboardService.search(USER_ID, ALL);

    expect(prisma.application.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.application.findMany).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      select: DASHBOARD_SELECT,
    });
  });

  it('reads every application whatever the filters are, the waiting list and the sources need them', async () => {
    prisma.application.findMany.mockResolvedValue([application]);

    const dashboard = await dashboardService.search(USER_ID, {
      timeZone: 'UTC',
      filters: [
        {
          field: DASHBOARD_FILTER_FIELD_CODES.createdAt,
          type: FILTER_TYPE_CODES.Range,
          from: '2026-12-01T00:00:00.000Z',
        },
        {
          field: DASHBOARD_FILTER_FIELD_CODES.source,
          type: FILTER_TYPE_CODES.In,
          values: [SOURCE_CODES.telegram],
        },
      ],
    });

    expect(prisma.application.findMany).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      select: DASHBOARD_SELECT,
    });
    expect(dashboard.total).toBe(0);
    expect(dashboard.sources).toEqual([
      { sourceCode: SOURCE_CODES.telegram, total: 0, applied: 0, interview: 0 },
    ]);
    expect(dashboard.waitingTotal).toBe(0);
  });

  it('limits the statistics by the date the application was added', async () => {
    prisma.application.findMany.mockResolvedValue([application]);

    const dashboard = await dashboardService.search(USER_ID, {
      timeZone: 'UTC',
      filters: [
        {
          field: DASHBOARD_FILTER_FIELD_CODES.createdAt,
          type: FILTER_TYPE_CODES.Range,
          from: '2026-12-01T00:00:00.000Z',
        },
      ],
    });

    expect(dashboard.total).toBe(0);
    expect(dashboard.sources).toEqual([]);
  });

  it('does not read the applications when a filter is wrong', async () => {
    await expect(
      dashboardService.search(USER_ID, {
        timeZone: 'UTC',
        filters: [{ field: 'userId', type: FILTER_TYPE_CODES.In, values: ['other-id'] }],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.application.findMany).not.toHaveBeenCalled();
  });

  it('reads the status history from the oldest record', () => {
    expect(DASHBOARD_SELECT.statusHistories.orderBy).toEqual({ createdAt: 'asc' });
  });

  it('counts the statistics for the current moment', async () => {
    prisma.application.findMany.mockResolvedValue([application]);

    const dashboard = await dashboardService.search(USER_ID, ALL);

    expect(dashboard.total).toBe(1);
    expect(dashboard.funnel).toEqual({ applied: 1, interview: 0, offer: 0 });
    expect(dashboard.activity[dashboard.activity.length - 1].date).toBe(Date.UTC(2026, 11, 16));
    expect(dashboard.waiting).toEqual([
      {
        id: 'application-id',
        position: 'Frontend developer',
        companyName: 'Acme',
        appliedAt: application.statusHistories[1].createdAt.getTime(),
      },
    ]);
  });
});
