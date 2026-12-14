import { Test, TestingModule } from '@nestjs/testing';
import {
  APPLICATION_STATUSES,
  DASHBOARD_PERIODS,
  DashboardRequestDto,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { DASHBOARD_SELECT } from './dashboard.const';
import { DashboardService } from './dashboard.service';
import { DashboardApplication } from './dashboard.type';

const NOW = new Date('2026-12-16T12:00:00.000Z');
const USER_ID = 'user-id';
const ALL: DashboardRequestDto = { period: DASHBOARD_PERIODS.all, sourceCodes: [] };

const application: DashboardApplication = {
  id: 'application-id',
  position: 'Frontend developer',
  status: APPLICATION_STATUSES.applied,
  createdAt: new Date('2026-11-01T10:00:00.000Z'),
  company: { name: 'Acme' },
  source: { code: SOURCE_CODES.linkedin },
  rejectReason: null,
  statusHistories: [
    { toStatus: APPLICATION_STATUSES.found, createdAt: new Date('2026-11-01T10:00:00.000Z') },
    { toStatus: APPLICATION_STATUSES.applied, createdAt: new Date('2026-11-02T10:00:00.000Z') },
  ],
};

describe('DashboardService', () => {
  let dashboardService: DashboardService;

  const prisma = {
    application: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });

    const module: TestingModule = await Test.createTestingModule({
      providers: [DashboardService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    dashboardService = module.get<DashboardService>(DashboardService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reads only the applications of the user and only the fields it needs', async () => {
    prisma.application.findMany.mockResolvedValue([]);

    await dashboardService.get(USER_ID, ALL);

    expect(prisma.application.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.application.findMany).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      select: DASHBOARD_SELECT,
    });
  });

  it('reads every application whatever the filters are, the weeks and the sources need them', async () => {
    prisma.application.findMany.mockResolvedValue([application]);

    const dashboard = await dashboardService.get(USER_ID, {
      period: DASHBOARD_PERIODS.days30,
      sourceCodes: [SOURCE_CODES.telegram],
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

  it('reads the status history from the oldest record', () => {
    expect(DASHBOARD_SELECT.statusHistories.orderBy).toEqual({ createdAt: 'asc' });
  });

  it('counts the statistics for the current moment', async () => {
    prisma.application.findMany.mockResolvedValue([application]);

    const dashboard = await dashboardService.get(USER_ID, ALL);

    expect(dashboard.total).toBe(1);
    expect(dashboard.funnel).toEqual({ applied: 1, interview: 0, offer: 0 });
    expect(dashboard.weeks[dashboard.weeks.length - 1].weekStart).toBe(Date.UTC(2026, 11, 14));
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
