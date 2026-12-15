import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DateRange } from '@angular/material/datepicker';
import { DASHBOARD_ALL_TIME } from '../dashboard.consts';
import { DashboardPeriod } from '../dashboard.type';
import { toPresetPeriod } from '../dashboard.utils';
import { DashboardPeriodComponent } from './dashboard-period.component';

const START = new Date(2026, 10, 3);
const END = new Date(2026, 10, 20);

describe('DashboardPeriodComponent', () => {
  let fixture: ComponentFixture<DashboardPeriodComponent>;
  let changes: DashboardPeriod[];

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getText(element: Element): string {
    return element.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function getPresets(): HTMLButtonElement[] {
    return Array.from(getElement().querySelectorAll('mat-button-toggle button'));
  }

  function getSelectedPresets(): string[] {
    return Array.from(getElement().querySelectorAll('.mat-button-toggle-checked'), getText);
  }

  function getDates(): string[] {
    return Array.from(getElement().querySelectorAll('input'), ({ value }) => value);
  }

  async function create(period: DashboardPeriod): Promise<void> {
    fixture = TestBed.createComponent(DashboardPeriodComponent);
    fixture.componentRef.setInput('period', period);
    changes = [];
    fixture.componentInstance.changed.subscribe((value) => changes.push(value));
    await fixture.whenStable();
  }

  it('offers the presets and starts with all time', async () => {
    await create(DASHBOARD_ALL_TIME);

    expect(getPresets().map(getText)).toEqual([
      'All time',
      '365 days',
      '90 days',
      '30 days',
      '7 days',
    ]);
    expect(getSelectedPresets()).toEqual(['All time']);
    expect(getDates()).toEqual(['', '']);
  });

  it('turns a preset into dates', async () => {
    await create(DASHBOARD_ALL_TIME);

    getPresets()[4].click();

    expect(changes).toEqual([toPresetPeriod(7, new Date())]);
  });

  it('selects the preset that has the same dates', async () => {
    await create(toPresetPeriod(30, new Date()));

    expect(getSelectedPresets()).toEqual(['30 days']);
  });

  it('shows the chosen dates and no preset for a custom range', async () => {
    await create({ start: START, end: END });

    expect(getSelectedPresets()).toEqual([]);
    expect(getDates()).toEqual(['Nov 3, 2026', 'Nov 20, 2026']);
  });

  it('waits for both dates', async () => {
    await create(DASHBOARD_ALL_TIME);

    fixture.componentInstance.changeRange(new DateRange(START, null));
    expect(changes).toEqual([]);

    fixture.componentInstance.changeRange(new DateRange(START, END));
    expect(changes).toEqual([{ start: START, end: END }]);
  });

  it('returns the previous dates when the calendar is closed halfway', async () => {
    await create({ start: START, end: END });

    fixture.componentInstance.changeRange(new DateRange(END, null));
    await fixture.whenStable();
    expect(getDates()).toEqual(['Nov 20, 2026', '']);

    fixture.componentInstance.dropUnfinishedRange();
    await fixture.whenStable();
    expect(getDates()).toEqual(['Nov 3, 2026', 'Nov 20, 2026']);
  });
});
