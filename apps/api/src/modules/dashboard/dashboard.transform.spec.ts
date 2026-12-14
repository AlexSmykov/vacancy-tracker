import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  DASHBOARD_PERIODS,
  DASHBOARD_WAITING_DAYS,
  DASHBOARD_WAITING_LIMIT,
  DASHBOARD_WEEK_COUNT,
  DashboardRequestDto,
  DAY_MS,
  REJECT_REASON_CODES,
  SOURCE_CODES,
  WEEK_MS,
} from '@vacancy-tracker/core';
import { getWeekStart, toDashboardDto } from './dashboard.transform';
import { DashboardApplication } from './dashboard.type';

const NOW = Date.UTC(2026, 11, 16, 12);
const THIS_WEEK = Date.UTC(2026, 11, 14);
const LAST_WEEK = THIS_WEEK - WEEK_MS;
const LONG_AGO = THIS_WEEK - DASHBOARD_WEEK_COUNT * WEEK_MS;
const ALL: DashboardRequestDto = { period: DASHBOARD_PERIODS.all, sourceCodes: [] };

let lastId = 0;

function createApplication(
  path: [ApplicationStatus, number][],
  overrides: Partial<DashboardApplication> = {},
): DashboardApplication {
  lastId += 1;

  return {
    id: `application-${lastId}`,
    position: 'Frontend developer',
    status: path[path.length - 1][0],
    createdAt: new Date(path[0][1]),
    company: { name: 'Acme' },
    source: { code: SOURCE_CODES.linkedin },
    rejectReason: null,
    statusHistories: path.map(([toStatus, time]) => ({ toStatus, createdAt: new Date(time) })),
    ...overrides,
  };
}

describe('toDashboardDto', () => {
  it('returns zeros when there are no applications', () => {
    const dashboard = toDashboardDto([], ALL, NOW);

    expect(dashboard.total).toBe(0);
    expect(dashboard.statuses).toEqual(
      Object.values(APPLICATION_STATUSES).map((status) => ({ status, count: 0 })),
    );
    expect(dashboard.funnel).toEqual({ applied: 0, interview: 0, offer: 0 });
    expect(dashboard.sources).toEqual([]);
    expect(dashboard.rejectReasons).toEqual([]);
    expect(dashboard.weeks).toHaveLength(DASHBOARD_WEEK_COUNT);
    expect(dashboard.waiting).toEqual([]);
    expect(dashboard.waitingTotal).toBe(0);
  });

  it('counts applications by the current status in the order of the pipeline', () => {
    const dashboard = toDashboardDto(
      [
        createApplication([['found', NOW]]),
        createApplication([['found', NOW]]),
        createApplication([
          ['found', NOW],
          ['applied', NOW],
        ]),
      ],
      ALL,
      NOW,
    );

    expect(dashboard.total).toBe(3);
    expect(dashboard.statuses).toEqual([
      { status: 'found', count: 2 },
      { status: 'applied', count: 1 },
      { status: 'interview', count: 0 },
      { status: 'offer', count: 0 },
      { status: 'rejected', count: 0 },
    ]);
  });

  describe('funnel', () => {
    it('keeps a stage after the application moved further or was rejected', () => {
      const dashboard = toDashboardDto(
        [
          createApplication([['found', NOW]]),
          createApplication([
            ['found', NOW],
            ['applied', NOW],
            ['rejected', NOW],
          ]),
          createApplication([
            ['found', NOW],
            ['applied', NOW],
            ['interview', NOW],
            ['offer', NOW],
          ]),
        ],
        ALL,
        NOW,
      );

      expect(dashboard.funnel).toEqual({ applied: 2, interview: 1, offer: 1 });
    });

    it('counts the skipped stages when the application jumped over them', () => {
      const dashboard = toDashboardDto(
        [
          createApplication([
            ['found', NOW],
            ['interview', NOW],
          ]),
        ],
        ALL,
        NOW,
      );

      expect(dashboard.funnel).toEqual({ applied: 1, interview: 1, offer: 0 });
    });

    it('does not count an application rejected before it was sent', () => {
      const dashboard = toDashboardDto(
        [
          createApplication([
            ['found', NOW],
            ['rejected', NOW],
          ]),
        ],
        ALL,
        NOW,
      );

      expect(dashboard.funnel).toEqual({ applied: 0, interview: 0, offer: 0 });
    });
  });

  it('groups by source with the biggest first and shows how far the applications got', () => {
    const telegram = { source: { code: SOURCE_CODES.telegram } };

    const dashboard = toDashboardDto(
      [
        createApplication([['found', NOW]], telegram),
        createApplication([['found', NOW]]),
        createApplication([
          ['found', NOW],
          ['applied', NOW],
        ]),
        createApplication([
          ['found', NOW],
          ['applied', NOW],
          ['interview', NOW],
        ]),
      ],
      ALL,
      NOW,
    );

    expect(dashboard.sources).toEqual([
      { sourceCode: SOURCE_CODES.linkedin, total: 3, applied: 2, interview: 1 },
      { sourceCode: SOURCE_CODES.telegram, total: 1, applied: 0, interview: 0 },
    ]);
  });

  it('groups the rejected applications by reason with the most frequent first', () => {
    const rejected = (code: string) =>
      createApplication(
        [
          ['found', NOW],
          ['rejected', NOW],
        ],
        { rejectReason: { code } },
      );

    const dashboard = toDashboardDto(
      [
        rejected(REJECT_REASON_CODES.rejectedByMe),
        rejected(REJECT_REASON_CODES.noResponse),
        rejected(REJECT_REASON_CODES.noResponse),
        createApplication([['found', NOW]]),
      ],
      ALL,
      NOW,
    );

    expect(dashboard.rejectReasons).toEqual([
      { rejectReasonCode: REJECT_REASON_CODES.noResponse, count: 2 },
      { rejectReasonCode: REJECT_REASON_CODES.rejectedByMe, count: 1 },
    ]);
  });

  describe('weeks', () => {
    it('returns the last weeks from the oldest to the current one', () => {
      const { weeks } = toDashboardDto([], ALL, NOW);

      expect(weeks[weeks.length - 1].weekStart).toBe(THIS_WEEK);
      expect(weeks[0].weekStart).toBe(THIS_WEEK - (DASHBOARD_WEEK_COUNT - 1) * WEEK_MS);
      expect(weeks[1].weekStart - weeks[0].weekStart).toBe(WEEK_MS);
    });

    it('puts an application into the week it was added and the week it was sent', () => {
      const { weeks } = toDashboardDto(
        [
          createApplication([
            ['found', LAST_WEEK],
            ['applied', THIS_WEEK + DAY_MS],
          ]),
          createApplication([['found', THIS_WEEK]]),
        ],
        ALL,
        NOW,
      );

      expect(weeks[weeks.length - 2]).toEqual({ weekStart: LAST_WEEK, found: 1, applied: 0 });
      expect(weeks[weeks.length - 1]).toEqual({ weekStart: THIS_WEEK, found: 1, applied: 1 });
    });

    it('counts only the first time the application was sent', () => {
      const { weeks } = toDashboardDto(
        [
          createApplication([
            ['found', LAST_WEEK],
            ['applied', LAST_WEEK],
            ['found', THIS_WEEK],
            ['applied', THIS_WEEK],
          ]),
        ],
        ALL,
        NOW,
      );

      expect(weeks[weeks.length - 2].applied).toBe(1);
      expect(weeks[weeks.length - 1].applied).toBe(0);
    });

    it('leaves out what happened before the first week', () => {
      const { weeks } = toDashboardDto(
        [
          createApplication([
            ['found', LONG_AGO],
            ['applied', LONG_AGO],
          ]),
        ],
        ALL,
        NOW,
      );

      expect(weeks.every((week) => week.found === 0 && week.applied === 0)).toBe(true);
    });
  });

  describe('waiting', () => {
    const BORDER = NOW - DASHBOARD_WAITING_DAYS * DAY_MS;

    const applied = (time: number, overrides: Partial<DashboardApplication> = {}) =>
      createApplication(
        [
          ['found', time - DAY_MS],
          ['applied', time],
        ],
        overrides,
      );

    it('returns applications sent long ago that are still without a reply', () => {
      const old = applied(BORDER, { position: 'Angular developer', company: { name: 'Globex' } });

      const dashboard = toDashboardDto([old, applied(BORDER + 1)], ALL, NOW);

      expect(dashboard.waiting).toEqual([
        { id: old.id, position: 'Angular developer', companyName: 'Globex', appliedAt: BORDER },
      ]);
      expect(dashboard.waitingTotal).toBe(1);
    });

    it('skips applications that already moved to another status', () => {
      const dashboard = toDashboardDto(
        [
          createApplication([
            ['found', BORDER - DAY_MS],
            ['applied', BORDER - DAY_MS],
            ['interview', NOW],
          ]),
          createApplication([['found', BORDER - DAY_MS]]),
        ],
        ALL,
        NOW,
      );

      expect(dashboard.waiting).toEqual([]);
    });

    it('counts the wait from the last time the application was sent', () => {
      const dashboard = toDashboardDto(
        [
          createApplication([
            ['found', BORDER - WEEK_MS],
            ['applied', BORDER - WEEK_MS],
            ['found', NOW - DAY_MS],
            ['applied', NOW],
          ]),
        ],
        ALL,
        NOW,
      );

      expect(dashboard.waiting).toEqual([]);
    });

    it('shows the oldest first and limits the list but not the total', () => {
      const applications = Array.from({ length: DASHBOARD_WAITING_LIMIT + 2 }, (_, index) =>
        applied(BORDER - index * DAY_MS),
      );

      const dashboard = toDashboardDto(applications, ALL, NOW);

      expect(dashboard.waiting).toHaveLength(DASHBOARD_WAITING_LIMIT);
      expect(dashboard.waiting[0].id).toBe(applications[applications.length - 1].id);
      expect(dashboard.waitingTotal).toBe(DASHBOARD_WAITING_LIMIT + 2);
    });
  });
});

describe('toDashboardDto with a period', () => {
  const MONTH: DashboardRequestDto = { period: DASHBOARD_PERIODS.days30, sourceCodes: [] };
  const QUARTER: DashboardRequestDto = { period: DASHBOARD_PERIODS.days90, sourceCodes: [] };
  const MONTH_START = NOW - 30 * DAY_MS;

  const recent = createApplication([
    ['found', MONTH_START],
    ['applied', NOW],
  ]);

  const old = createApplication(
    [
      ['found', MONTH_START - 1],
      ['applied', MONTH_START - 1],
      ['rejected', NOW],
    ],
    { source: { code: SOURCE_CODES.telegram }, rejectReason: { code: 'noResponse' } },
  );

  it('takes only the applications added during the period', () => {
    const dashboard = toDashboardDto([recent, old], MONTH, NOW);

    expect(dashboard.total).toBe(1);
    expect(dashboard.funnel).toEqual({ applied: 1, interview: 0, offer: 0 });
    expect(dashboard.statuses.find(({ status }) => status === 'rejected')?.count).toBe(0);
    expect(dashboard.rejectReasons).toEqual([]);
    expect(dashboard.sources).toEqual([
      { sourceCode: SOURCE_CODES.linkedin, total: 1, applied: 1, interview: 0 },
    ]);
  });

  it('takes a longer period when asked', () => {
    expect(toDashboardDto([recent, old], QUARTER, NOW).total).toBe(2);
    expect(toDashboardDto([recent, old], ALL, NOW).total).toBe(2);
  });

  it('keeps the weeks and the waiting list independent of the period', () => {
    const waiting = createApplication([
      ['found', NOW - 100 * DAY_MS],
      ['applied', NOW - 6 * DAY_MS - DASHBOARD_WAITING_DAYS * DAY_MS],
    ]);

    const dashboard = toDashboardDto([waiting], MONTH, NOW);

    expect(dashboard.total).toBe(0);
    expect(dashboard.waitingTotal).toBe(1);
    expect(dashboard.weeks.reduce((sum, week) => sum + week.applied, 0)).toBe(1);
  });
});

describe('toDashboardDto with chosen sources', () => {
  const linkedin = createApplication([
    ['found', THIS_WEEK],
    ['applied', THIS_WEEK],
    ['interview', NOW],
  ]);

  const telegram = createApplication(
    [
      ['found', LAST_WEEK],
      ['applied', NOW - DASHBOARD_WAITING_DAYS * DAY_MS],
    ],
    { source: { code: SOURCE_CODES.telegram } },
  );

  const referral = createApplication([['found', THIS_WEEK]], {
    source: { code: SOURCE_CODES.referral },
  });

  const applications = [linkedin, telegram, referral];

  const chosen = (...sourceCodes: DashboardRequestDto['sourceCodes']): DashboardRequestDto => ({
    period: DASHBOARD_PERIODS.all,
    sourceCodes,
  });

  it('counts only the applications from the chosen sources', () => {
    const dashboard = toDashboardDto(applications, chosen(SOURCE_CODES.telegram), NOW);

    expect(dashboard.total).toBe(1);
    expect(dashboard.funnel).toEqual({ applied: 1, interview: 0, offer: 0 });
    expect(dashboard.waiting.map(({ id }) => id)).toEqual([telegram.id]);
    expect(dashboard.weeks[dashboard.weeks.length - 1].found).toBe(0);
    expect(dashboard.weeks[dashboard.weeks.length - 2].found).toBe(1);
  });

  it('adds up several chosen sources', () => {
    const dashboard = toDashboardDto(
      applications,
      chosen(SOURCE_CODES.telegram, SOURCE_CODES.linkedin),
      NOW,
    );

    expect(dashboard.total).toBe(2);
    expect(dashboard.funnel).toEqual({ applied: 2, interview: 1, offer: 0 });
  });

  it('still lists every source so that another one can be chosen', () => {
    const dashboard = toDashboardDto(applications, chosen(SOURCE_CODES.telegram), NOW);

    expect(dashboard.sources.map(({ sourceCode }) => sourceCode)).toEqual([
      SOURCE_CODES.linkedin,
      SOURCE_CODES.referral,
      SOURCE_CODES.telegram,
    ]);
  });

  it('keeps a chosen source in the list even without applications, so that it can be unchosen', () => {
    const dashboard = toDashboardDto(applications, chosen(SOURCE_CODES.hireHi), NOW);

    expect(dashboard.total).toBe(0);
    expect(dashboard.sources).toHaveLength(4);
    expect(dashboard.sources[dashboard.sources.length - 1]).toEqual({
      sourceCode: SOURCE_CODES.hireHi,
      total: 0,
      applied: 0,
      interview: 0,
    });
  });
});

describe('getWeekStart', () => {
  it('returns Monday midnight in UTC for any day of the week', () => {
    expect(getWeekStart(Date.UTC(2026, 11, 14))).toBe(THIS_WEEK);
    expect(getWeekStart(Date.UTC(2026, 11, 16, 12))).toBe(THIS_WEEK);
    expect(getWeekStart(Date.UTC(2026, 11, 20, 23, 59))).toBe(THIS_WEEK);
    expect(getWeekStart(Date.UTC(2026, 11, 13, 23, 59))).toBe(LAST_WEEK);
  });

  it('crosses the border of a month and a year', () => {
    expect(getWeekStart(Date.UTC(2027, 0, 1))).toBe(Date.UTC(2026, 11, 28));
  });
});
