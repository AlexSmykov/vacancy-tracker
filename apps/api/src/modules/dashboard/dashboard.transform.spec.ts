import {
  APPLICATION_STATUS_CODES,
  ApplicationStatus,
  DASHBOARD_WAITING_DAYS,
  DASHBOARD_WAITING_LIMIT,
  DAY_MS,
  HOUR_MS,
  REJECT_REASON_CODES,
  SOURCE_CODES,
  WEEK_MS,
} from '@vacancy-tracker/core';
import { DASHBOARD_MAX_DAYS } from './dashboard.const';
import { createDayGetter, toDashboardDto } from './dashboard.transform';
import { DashboardApplication, DashboardFilter } from './dashboard.type';

const NOW = Date.UTC(2026, 11, 16, 12);
const THIS_WEEK = Date.UTC(2026, 11, 14);
const TODAY = Date.UTC(2026, 11, 16);
const LAST_WEEK = THIS_WEEK - WEEK_MS;
const ALL: DashboardFilter = { from: null, to: null, sourceCodes: [], timeZone: 'UTC' };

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
      Object.values(APPLICATION_STATUS_CODES).map((status) => ({ status, count: 0 })),
    );
    expect(dashboard.funnel).toEqual({ applied: 0, interview: 0, offer: 0 });
    expect(dashboard.sources).toEqual([]);
    expect(dashboard.rejectReasons).toEqual([]);
    expect(dashboard.activity).toEqual([{ date: TODAY, found: 0, applied: 0 }]);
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

  describe('activity', () => {
    const getActivity = (applications: DashboardApplication[], filter: Partial<DashboardFilter>) =>
      toDashboardDto(applications, { ...ALL, ...filter }, NOW).activity;

    it('goes day by day from the first activity to today without the period', () => {
      const activity = getActivity(
        [
          createApplication([['found', NOW]]),
          createApplication([
            ['found', TODAY - 3 * DAY_MS],
            ['applied', TODAY - 2 * DAY_MS],
          ]),
        ],
        {},
      );

      expect(activity).toEqual([
        { date: TODAY - 3 * DAY_MS, found: 1, applied: 0 },
        { date: TODAY - 2 * DAY_MS, found: 0, applied: 1 },
        { date: TODAY - DAY_MS, found: 0, applied: 0 },
        { date: TODAY, found: 1, applied: 0 },
      ]);
    });

    it('covers the whole period even before the first activity', () => {
      const activity = getActivity([createApplication([['found', NOW]])], {
        from: TODAY - 364 * DAY_MS,
        to: NOW,
      });

      expect(activity).toHaveLength(365);
      expect(activity[0]).toEqual({ date: TODAY - 364 * DAY_MS, found: 0, applied: 0 });
      expect(activity[364]).toEqual({ date: TODAY, found: 1, applied: 0 });
    });

    it('adds up what happened on the same day', () => {
      const activity = getActivity(
        [
          createApplication([
            ['found', TODAY],
            ['applied', NOW],
          ]),
          createApplication([['found', NOW]]),
        ],
        {},
      );

      expect(activity).toEqual([{ date: TODAY, found: 2, applied: 1 }]);
    });

    it('counts only what happened during the period', () => {
      const activity = getActivity(
        [
          createApplication([
            ['found', LAST_WEEK - 1],
            ['applied', LAST_WEEK],
          ]),
          createApplication([
            ['found', LAST_WEEK + DAY_MS],
            ['applied', LAST_WEEK + 2 * DAY_MS],
          ]),
        ],
        { from: LAST_WEEK, to: LAST_WEEK + 2 * DAY_MS - 1 },
      );

      expect(activity).toEqual([
        { date: LAST_WEEK, found: 0, applied: 1 },
        { date: LAST_WEEK + DAY_MS, found: 1, applied: 0 },
      ]);
    });

    it('stops today when the period ends in the future', () => {
      const activity = getActivity([], { from: THIS_WEEK, to: NOW + 10 * WEEK_MS });

      expect(activity.map(({ date }) => date)).toEqual([THIS_WEEK, THIS_WEEK + DAY_MS, TODAY]);
    });

    it('is empty when the period ends before it starts', () => {
      expect(getActivity([], { from: NOW, to: LAST_WEEK })).toEqual([]);
    });

    it('limits the number of days and keeps the latest', () => {
      const activity = getActivity([], { from: 0 });

      expect(activity).toHaveLength(DASHBOARD_MAX_DAYS);
      expect(activity[activity.length - 1].date).toBe(TODAY);
    });

    it('splits the days at midnight of the time zone', () => {
      const midnightInTbilisi = TODAY - 4 * HOUR_MS;

      const activity = getActivity([createApplication([['found', midnightInTbilisi]])], {
        from: midnightInTbilisi,
        timeZone: 'Asia/Tbilisi',
      });

      expect(activity).toEqual([{ date: TODAY, found: 1, applied: 0 }]);
    });

    it('counts only the first time the application was sent', () => {
      const activity = getActivity(
        [
          createApplication([
            ['found', THIS_WEEK],
            ['applied', THIS_WEEK],
            ['found', TODAY],
            ['applied', TODAY],
          ]),
        ],
        {},
      );

      expect(activity.map(({ applied }) => applied)).toEqual([1, 0, 0]);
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
  const MONTH_START = NOW - 30 * DAY_MS;
  const MONTH: DashboardFilter = { ...ALL, from: MONTH_START, to: NOW };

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

  it('takes every application without the period', () => {
    expect(toDashboardDto([recent, old], ALL, NOW).total).toBe(2);
  });

  it('takes a period open on one side and includes its border', () => {
    const since = toDashboardDto([recent, old], { ...ALL, from: MONTH_START }, NOW);
    const until = toDashboardDto([recent, old], { ...ALL, to: MONTH_START - 1 }, NOW);

    expect(since.sources.map(({ sourceCode }) => sourceCode)).toEqual([SOURCE_CODES.linkedin]);
    expect(until.sources.map(({ sourceCode }) => sourceCode)).toEqual([SOURCE_CODES.telegram]);
  });

  it('keeps the waiting list independent of the period', () => {
    const waiting = createApplication([
      ['found', NOW - 100 * DAY_MS],
      ['applied', NOW - 6 * DAY_MS - DASHBOARD_WAITING_DAYS * DAY_MS],
    ]);

    const dashboard = toDashboardDto([waiting], MONTH, NOW);

    expect(dashboard.total).toBe(0);
    expect(dashboard.waitingTotal).toBe(1);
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

  const chosen = (...sourceCodes: DashboardFilter['sourceCodes']): DashboardFilter => ({
    ...ALL,
    sourceCodes,
  });

  it('counts only the applications from the chosen sources', () => {
    const dashboard = toDashboardDto(applications, chosen(SOURCE_CODES.telegram), NOW);

    expect(dashboard.total).toBe(1);
    expect(dashboard.funnel).toEqual({ applied: 1, interview: 0, offer: 0 });
    expect(dashboard.waiting.map(({ id }) => id)).toEqual([telegram.id]);
    expect(dashboard.activity.filter(({ found }) => found > 0)).toEqual([
      { date: LAST_WEEK, found: 1, applied: 0 },
    ]);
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

describe('createDayGetter', () => {
  it('returns the date in the time zone as midnight in UTC', () => {
    const moment = Date.UTC(2026, 11, 15, 21);

    expect(createDayGetter('UTC')(moment)).toBe(Date.UTC(2026, 11, 15));
    expect(createDayGetter('Asia/Tbilisi')(moment)).toBe(Date.UTC(2026, 11, 16));
  });

  it('follows the clock change', () => {
    const getDay = createDayGetter('Europe/Berlin');
    const winterDay = Date.UTC(2026, 2, 23);
    const summerDay = Date.UTC(2026, 2, 30);

    expect(getDay(winterDay - HOUR_MS)).toBe(winterDay);
    expect(getDay(summerDay - 2 * HOUR_MS)).toBe(summerDay);
    expect(getDay(summerDay - 2 * HOUR_MS - 1)).toBe(summerDay - DAY_MS);
  });
});
