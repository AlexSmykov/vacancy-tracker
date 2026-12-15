import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DAY_MS } from '@vacancy-tracker/core';
import { DashboardActivityComponent } from './dashboard-activity.component';

const MONDAY = Date.UTC(2025, 11, 15);

describe('DashboardActivityComponent', () => {
  let fixture: ComponentFixture<DashboardActivityComponent>;

  function getTexts(selector: string): string[] {
    const element = fixture.nativeElement as HTMLElement;

    return Array.from(
      element.querySelectorAll(selector),
      ({ textContent }) => textContent?.trim() ?? '',
    );
  }

  async function create(length: number): Promise<void> {
    const days = Array.from({ length }, (_, index) => ({
      date: MONDAY + index * DAY_MS,
      found: 2,
      applied: 1,
    }));

    fixture = TestBed.createComponent(DashboardActivityComponent);
    fixture.componentRef.setInput('days', days);
    await fixture.whenStable();
  }

  it('signs every day of a short period', async () => {
    await create(3);

    expect(getTexts('.date')).toEqual(['Dec 15', 'Dec 16', 'Dec 17']);
    expect(getTexts('.value')).toEqual(['2', '1', '2', '1', '2', '1']);
    expect(getTexts('.column-text')[0]).toBe('Mon, Dec 15, 2025: 2 added, 1 sent');
    expect(getTexts('.hint')[0]).toContain('by day');
  });

  it('shows up to ten days as days', async () => {
    await create(10);

    expect(getTexts('.column')).toHaveLength(10);
    expect(getTexts('.date')).toHaveLength(10);
  });

  it('merges a longer period into weeks', async () => {
    await create(11);

    expect(getTexts('.date')).toEqual(['Dec 15', 'Dec 22']);
    expect(getTexts('.column-text')[0]).toBe('Dec 15 – Dec 21, 2025: 14 added, 7 sent');
    expect(getTexts('.hint')[0]).toContain('by week');
  });

  it('signs only some weeks when there are more of them', async () => {
    await create(14 * 7);

    expect(getTexts('.column')).toHaveLength(14);
    expect(getTexts('.date')).toHaveLength(5);
    expect(getTexts('.value')).toHaveLength(28);
  });

  it('fits a year and keeps the numbers only in the text', async () => {
    await create(365);

    expect(getTexts('.column')).toHaveLength(53);
    expect(getTexts('.date')).toHaveLength(6);
    expect(getTexts('.value')).toHaveLength(0);
    expect(getTexts('.column-text')).toHaveLength(53);
  });
});
