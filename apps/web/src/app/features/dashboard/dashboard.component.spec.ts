import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardDto, DAY_MS, SOURCE_CODES } from '@vacancy-tracker/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { DashboardApiService } from '../../core/api/dashboard/dashboard-api.service';
import DashboardComponent from './dashboard.component';
import { getTimeZone } from './dashboard.utils';

const timeZone = getTimeZone();

const dashboard: DashboardDto = {
  total: 10,
  statuses: [
    { status: 'found', count: 4 },
    { status: 'applied', count: 3 },
    { status: 'interview', count: 1 },
    { status: 'offer', count: 0 },
    { status: 'rejected', count: 2 },
  ],
  funnel: { applied: 6, interview: 3, offer: 0 },
  sources: [
    { sourceCode: SOURCE_CODES.linkedin, total: 8, applied: 6, interview: 3 },
    { sourceCode: SOURCE_CODES.telegram, total: 2, applied: 0, interview: 0 },
  ],
  rejectReasons: [{ rejectReasonCode: 'noResponse', count: 2 }],
  activity: [
    { date: Date.UTC(2026, 11, 14), found: 6, applied: 0 },
    { date: Date.UTC(2026, 11, 15), found: 4, applied: 3 },
  ],
  waiting: [
    {
      id: 'application-1',
      position: 'Angular developer',
      companyName: 'Globex',
      appliedAt: Date.now() - 20 * DAY_MS,
    },
  ],
  waitingTotal: 3,
};

const empty: DashboardDto = {
  ...dashboard,
  total: 0,
  statuses: [],
  funnel: { applied: 0, interview: 0, offer: 0 },
  sources: [],
  rejectReasons: [],
  waiting: [],
  waitingTotal: 0,
};

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;

  const api = { search: vi.fn<(request: unknown) => Observable<DashboardDto>>() };

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getText(element: Element | null | undefined): string {
    return element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function getTexts(selector: string): string[] {
    return Array.from(getElement().querySelectorAll(selector), getText);
  }

  function getButton(text: string): HTMLButtonElement | undefined {
    return Array.from(getElement().querySelectorAll('button')).find((button) =>
      getText(button).includes(text),
    );
  }

  async function click(text: string): Promise<void> {
    getButton(text)?.click();
    await fixture.whenStable();
  }

  async function create(): Promise<void> {
    fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
  }

  beforeEach(() => {
    api.search.mockReset();
    api.search.mockReturnValue(of(dashboard));

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: DashboardApiService, useValue: api }],
    });
  });

  it('shows the totals with the share of the previous step', async () => {
    await create();

    expect(getTexts('.metric')).toEqual([
      'Applications104 not sent yet',
      'Sent660% of applications',
      'Interviews350% of sent',
      'Offers00% of interviews',
    ]);
  });

  it('shows how many applications are in every status', async () => {
    await create();

    const pipeline = getElement().querySelectorAll('vt-dashboard-bars')[0];

    expect(Array.from(pipeline.querySelectorAll('.row'), getText)).toEqual([
      'Found4',
      'Applied3',
      'Interview1',
      'Offer0',
      'Rejected2',
    ]);
  });

  it('shows the activity', async () => {
    await create();

    expect(getTexts('.date')).toEqual(['Dec 14', 'Dec 15']);
    expect(getTexts('.column-text')).toEqual([
      'Mon, Dec 14, 2026: 6 added, 0 sent',
      'Tue, Dec 15, 2026: 4 added, 3 sent',
    ]);
  });

  it('links to the applications that wait for a reply', async () => {
    await create();

    const row = getElement().querySelector('vt-dashboard-waiting .row');

    expect(getText(row)).toBe('Angular developerGlobex20 days');
    expect(row?.getAttribute('href')).toBe('/application/application-1');
    expect(getTexts('.more')).toEqual(['And 2 more']);
  });

  it('asks for another period', async () => {
    await create();
    await click('30 days');

    expect(api.search).toHaveBeenCalledTimes(2);
    expect(api.search).toHaveBeenLastCalledWith({
      timeZone,
      filters: [expect.objectContaining({ field: 'createdAt', type: 'range' })],
    });
  });

  it('filters by several sources and clears the choice', async () => {
    await create();

    expect(getButton('Clear')).toBeUndefined();

    await click('LinkedIn');
    await click('Telegram');

    expect(api.search).toHaveBeenLastCalledWith({
      timeZone,
      filters: [{ field: 'source.code', type: 'in', values: ['linkedin', 'telegram'] }],
    });
    expect(getButton('LinkedIn')?.getAttribute('aria-pressed')).toBe('true');

    await click('Clear');

    expect(api.search).toHaveBeenLastCalledWith({ filters: [], timeZone });
    expect(getButton('LinkedIn')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows which share of a source got to an interview', async () => {
    await create();

    expect(getText(getButton('LinkedIn')?.querySelector('.share'))).toBe('50%');
    expect(getText(getButton('Telegram')?.querySelector('.share'))).toBe('None sent');
  });

  it('invites to add an application when there are none', async () => {
    api.search.mockReturnValue(of(empty));
    await create();

    expect(getTexts('.message-title')).toEqual(['Add your first application']);
    expect(getElement().querySelector('.message a')?.getAttribute('href')).toBe('/application/new');
    expect(getElement().querySelector('vt-dashboard-period')).toBeNull();
  });

  it('shows zeros and keeps the filter when only the period is empty', async () => {
    await create();
    api.search.mockReturnValue(of(empty));
    await click('30 days');

    expect(getElement().querySelector('.message')).toBeNull();
    expect(getElement().querySelector('vt-dashboard-period')).not.toBeNull();
    expect(getTexts('.metric')[1]).toBe('Sent0No applications yet');
  });

  it('keeps the previous numbers on the screen while the next ones are loading', async () => {
    await create();

    const answer = new Subject<DashboardDto>();
    api.search.mockReturnValue(answer);
    await click('30 days');

    expect(getElement().querySelector('mat-progress-bar')).not.toBeNull();
    expect(getElement().querySelector('.content.outdated')).not.toBeNull();

    answer.next(dashboard);
    await fixture.whenStable();

    expect(getElement().querySelector('mat-progress-bar')).toBeNull();
    expect(getElement().querySelector('.content.outdated')).toBeNull();
  });

  it('offers to try again after a failure', async () => {
    api.search.mockReturnValueOnce(throwError(() => new Error('failed')));
    await create();

    expect(getTexts('.message-title')).toEqual(["Couldn't load the statistics"]);

    await click('Try again');

    expect(api.search).toHaveBeenCalledTimes(2);
    expect(getTexts('.metric')).toHaveLength(4);
  });
});
