import { DASHBOARD_ALL_TIME } from './dashboard.consts';
import {
  calculateAsPercent,
  calculateBarSize,
  getWeekStart,
  isSamePeriod,
  mergeIntoWeeks,
  toDashboardFilters,
  toPresetPeriod,
  toShareText,
} from './dashboard.utils';

const TODAY = new Date(2026, 11, 15, 18, 30);

describe('calculateAsPercent', () => {
  it('returns the rounded share of the whole', () => {
    expect(calculateAsPercent(1, 3)).toBe(33);
    expect(calculateAsPercent(2, 3)).toBe(67);
    expect(calculateAsPercent(5, 5)).toBe(100);
    expect(calculateAsPercent(0, 5)).toBe(0);
  });

  it('returns null when there is nothing to take a share of', () => {
    expect(calculateAsPercent(0, 0)).toBeNull();
  });
});

describe('toShareText', () => {
  it('describes the share of the previous step', () => {
    expect(toShareText(20, 'sent')).toBe('20% of sent');
    expect(toShareText(0, 'sent')).toBe('0% of sent');
  });

  it('says that the previous step is empty', () => {
    expect(toShareText(null, 'interviews')).toBe('No interviews yet');
  });
});

describe('calculateBarSize', () => {
  it('compares the value with the biggest one', () => {
    expect(calculateBarSize(5, [10, 5, 0])).toBe(50);
    expect(calculateBarSize(10, [10, 5, 0])).toBe(100);
  });

  it('returns zero when there is nothing to compare with', () => {
    expect(calculateBarSize(0, [0, 0])).toBe(0);
    expect(calculateBarSize(0, [])).toBe(0);
  });
});

describe('toPresetPeriod', () => {
  it('counts the days back including today', () => {
    expect(toPresetPeriod(7, TODAY)).toEqual({
      start: new Date(2026, 11, 9),
      end: new Date(2026, 11, 15),
    });
    expect(toPresetPeriod(30, TODAY).start).toEqual(new Date(2026, 10, 16));
  });

  it('has no borders for all time', () => {
    expect(toPresetPeriod(null, TODAY)).toEqual({ start: null, end: null });
  });
});

describe('isSamePeriod', () => {
  it('compares the dates and not the objects', () => {
    expect(isSamePeriod(toPresetPeriod(7, TODAY), toPresetPeriod(7, TODAY))).toBe(true);
    expect(isSamePeriod(DASHBOARD_ALL_TIME, { start: null, end: null })).toBe(true);
  });

  it('finds the difference', () => {
    expect(isSamePeriod(toPresetPeriod(7, TODAY), toPresetPeriod(30, TODAY))).toBe(false);
    expect(isSamePeriod(toPresetPeriod(7, TODAY), DASHBOARD_ALL_TIME)).toBe(false);
  });
});

describe('toDashboardFilters', () => {
  it('has no filters when nothing is chosen', () => {
    expect(toDashboardFilters(DASHBOARD_ALL_TIME, [])).toEqual([]);
  });

  it('takes the last day of the period as a whole', () => {
    const period = { start: new Date(2026, 11, 1), end: new Date(2026, 11, 15) };

    expect(toDashboardFilters(period, ['linkedin'])).toEqual([
      {
        field: 'createdAt',
        type: 'range',
        from: new Date(2026, 11, 1).toISOString(),
        to: new Date(2026, 11, 15, 23, 59, 59, 999).toISOString(),
      },
      { field: 'source.code', type: 'in', values: ['linkedin'] },
    ]);
  });
});

describe('getWeekStart', () => {
  it('returns the Monday of the week', () => {
    const monday = Date.UTC(2026, 11, 14);

    expect(getWeekStart(monday)).toBe(monday);
    expect(getWeekStart(Date.UTC(2026, 11, 16))).toBe(monday);
    expect(getWeekStart(Date.UTC(2026, 11, 20))).toBe(monday);
    expect(getWeekStart(Date.UTC(2026, 11, 13))).toBe(Date.UTC(2026, 11, 7));
  });

  it('works across the border of a year', () => {
    expect(getWeekStart(Date.UTC(2027, 0, 1))).toBe(Date.UTC(2026, 11, 28));
  });
});

describe('mergeIntoWeeks', () => {
  it('adds up the days of every week and keeps the empty weeks', () => {
    const days = Array.from({ length: 16 }, (_, index) => ({
      date: Date.UTC(2026, 11, 1 + index),
      found: index < 6 ? 0 : 1,
      applied: index === 15 ? 3 : 0,
    }));

    expect(mergeIntoWeeks(days)).toEqual([
      { date: Date.UTC(2026, 10, 30), found: 0, applied: 0 },
      { date: Date.UTC(2026, 11, 7), found: 7, applied: 0 },
      { date: Date.UTC(2026, 11, 14), found: 3, applied: 3 },
    ]);
  });

  it('has no weeks without days', () => {
    expect(mergeIntoWeeks([])).toEqual([]);
  });
});
