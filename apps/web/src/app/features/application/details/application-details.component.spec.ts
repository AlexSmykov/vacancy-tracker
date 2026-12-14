import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ApplicationFullDto, SOURCE_CODES } from '@vacancy-tracker/core';
import ApplicationDetailsComponent from './application-details.component';
import { ApplicationDetailsPageActions } from './store/application-details.actions';
import {
  applicationDetailsFeature,
  ApplicationDetailsState,
} from './store/application-details.reducer';

const APPLICATION_ID = 'application-1';
const CREATED_AT = Date.UTC(2026, 11, 1, 10);
const APPLIED_AT = Date.UTC(2026, 11, 3, 10);

const application: ApplicationFullDto = {
  id: APPLICATION_ID,
  position: 'Frontend Developer',
  status: 'applied',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: 'https://example.com/cv',
  note: 'Asked about relocation',
  company: { id: 'company-1', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.linkedin,
  createdAt: CREATED_AT,
  updatedAt: APPLIED_AT,
  editedBy: { type: 'apiToken', tokenName: 'Claude' },
  rejectReasonCode: null,
  rejectComment: null,
  statusHistory: [
    {
      status: 'found',
      editedAt: CREATED_AT,
      editedBy: { type: 'user', tokenName: null },
      comment: null,
    },
    {
      status: 'applied',
      editedAt: APPLIED_AT,
      editedBy: { type: 'apiToken', tokenName: 'Claude' },
      comment: 'Sent CV',
    },
  ],
};

const emptyState: ApplicationDetailsState = { application: null, loading: false };

describe('ApplicationDetailsComponent', () => {
  let fixture: ComponentFixture<ApplicationDetailsComponent>;
  let store: MockStore;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getText(selector: string): string {
    return getElement().querySelector(selector)?.textContent?.trim() ?? '';
  }

  function getFacts(): Record<string, string> {
    const terms = Array.from(getElement().querySelectorAll('dt'));

    return Object.fromEntries(
      terms.map((term) => [
        term.textContent?.trim() ?? '',
        term.nextElementSibling?.textContent?.trim() ?? '',
      ]),
    );
  }

  function getButton(text: string): HTMLButtonElement | undefined {
    return Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    );
  }

  async function setState(changes: Partial<ApplicationDetailsState>): Promise<void> {
    store.setState({ [applicationDetailsFeature.name]: { ...emptyState, ...changes } });
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApplicationDetailsComponent],
      providers: [
        provideRouter([]),
        provideMockStore({ initialState: { [applicationDetailsFeature.name]: emptyState } }),
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');

    fixture = TestBed.createComponent(ApplicationDetailsComponent);
    fixture.componentRef.setInput('applicationId', APPLICATION_ID);

    await fixture.whenStable();
  });

  it('asks for the application by the id from the route', () => {
    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(
      ApplicationDetailsPageActions.opened({ id: APPLICATION_ID }),
    );
  });

  it('asks for another application when the id in the route changes', async () => {
    fixture.componentRef.setInput('applicationId', 'application-2');
    await fixture.whenStable();

    expect(store.dispatch).toHaveBeenLastCalledWith(
      ApplicationDetailsPageActions.opened({ id: 'application-2' }),
    );
  });

  it('shows the position, the company and the status', async () => {
    await setState({ application });

    expect(getText('h1')).toBe('Frontend Developer');
    expect(getText('.company')).toBe('Acme');
    expect(getText('.summary vt-application-status-chip')).toBe('Applied');
  });

  it('shows the facts about the application with working links', async () => {
    await setState({ application });

    const facts = getFacts();
    const links = Array.from(getElement().querySelectorAll<HTMLAnchorElement>('dd a'), (link) =>
      link.getAttribute('href'),
    );

    expect(facts['Source']).toBe('LinkedIn');
    expect(facts['Note']).toBe('Asked about relocation');
    expect(facts['Added']).toContain('Dec 1, 2026');
    expect(facts['Updated']).toContain('Dec 3, 2026');
    expect(facts['Updated']).toContain('via API token "Claude"');
    expect(links).toEqual(['https://example.com/vacancy', 'https://example.com/cv']);
  });

  it('does not name an editor when the user made the last change', async () => {
    await setState({
      application: { ...application, editedBy: { type: 'user', tokenName: null } },
    });

    expect(getFacts()['Updated']).not.toContain('via');
  });

  it('leaves out the facts that the application does not have', async () => {
    await setState({ application: { ...application, resumeLink: null, note: null } });

    expect(Object.keys(getFacts())).toEqual(['Source', 'Vacancy', 'Added', 'Updated']);
  });

  it('shows the reason and the comment of a rejected application', async () => {
    await setState({
      application: {
        ...application,
        status: 'rejected',
        rejectReasonCode: 'rejectedByCompany',
        rejectComment: 'No fit',
      },
    });

    const facts = getFacts();

    expect(getText('.summary vt-application-status-chip')).toBe('Rejected');
    expect(facts['Reject reason']).toBe('Rejected by the company');
    expect(facts['Reject comment']).toBe('No fit');
  });

  it('shows the status history from the newest record to the oldest', async () => {
    await setState({ application });

    const records = Array.from(getElement().querySelectorAll('.record'), (record) => [
      record.querySelector('.record-status')?.textContent?.trim(),
      record.querySelector('.record-comment')?.textContent?.trim() ?? null,
      record.querySelector('vt-edited-by')?.textContent?.trim(),
    ]);

    expect(records).toEqual([
      ['Applied', 'Sent CV', 'via API token "Claude"'],
      ['Found', null, ''],
    ]);
    expect(getText('.record-date')).toContain('Dec 3, 2026');
  });

  it('links to the form of the application and back to the list', async () => {
    await setState({ application });

    const links = Array.from(getElement().querySelectorAll('vt-page-header a'), (link) =>
      link.getAttribute('href'),
    );

    expect(links).toEqual(['/application/list', '/application/application-1/edit']);
  });

  it('sends the status chosen in the dialog', async () => {
    await setState({ application });

    getButton('Change status')?.click();
    await fixture.whenStable();

    document.querySelector<HTMLElement>('mat-dialog-container mat-select')?.click();
    await fixture.whenStable();

    Array.from(document.querySelectorAll<HTMLElement>('mat-option'))
      .find((option) => option.textContent?.trim() === 'Interview')
      ?.click();
    await fixture.whenStable();

    getButton('Save')?.click();

    await vi.waitFor(() =>
      expect(store.dispatch).toHaveBeenLastCalledWith(
        ApplicationDetailsPageActions.statusChangeSubmitted({
          id: APPLICATION_ID,
          change: { status: 'interview', rejectReasonCode: null, comment: null },
        }),
      ),
    );
  });

  it('sends nothing when the dialog is cancelled', async () => {
    await setState({ application });

    getButton('Change status')?.click();
    await fixture.whenStable();

    getButton('Cancel')?.click();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());

    expect(store.dispatch).toHaveBeenCalledTimes(1);
  });

  it('puts the deletion next to the editing', async () => {
    await setState({ application });

    const actions = Array.from(getElement().querySelectorAll('[vtPageHeaderActions]'), (action) =>
      action.textContent?.trim(),
    );

    expect(actions).toEqual(['Delete', 'Edit', 'Change status']);
  });

  it('asks before deleting and deletes the application after confirmation', async () => {
    await setState({ application });

    getButton('Delete')?.click();
    await fixture.whenStable();

    expect(document.querySelector('mat-dialog-container h2')?.textContent).toBe(
      'Delete application?',
    );
    expect(store.dispatch).toHaveBeenCalledTimes(1);

    Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button'))
      .find((button) => button.textContent?.trim() === 'Delete')
      ?.click();

    await vi.waitFor(() =>
      expect(store.dispatch).toHaveBeenLastCalledWith(
        ApplicationDetailsPageActions.deleteConfirmed({ id: APPLICATION_ID }),
      ),
    );
  });

  it('keeps the application when the deletion is cancelled', async () => {
    await setState({ application });

    getButton('Delete')?.click();
    await fixture.whenStable();

    getButton('Cancel')?.click();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());

    expect(store.dispatch).toHaveBeenCalledTimes(1);
  });

  it('does not let delete while a request is in progress', async () => {
    await setState({ application, loading: true });

    expect(getButton('Delete')?.disabled).toBe(true);
  });

  it('says that the application is not found when nothing is loaded', () => {
    expect(getText('.missing')).toContain('Application not found');
    expect(getElement().querySelector('.missing .back')?.getAttribute('href')).toBe(
      '/application/list',
    );
    expect(getElement().querySelector('dl')).toBeNull();
  });

  it('shows the progress bar instead of the not found text while loading', async () => {
    await setState({ loading: true });

    expect(getElement().querySelector('mat-progress-bar')).not.toBeNull();
    expect(getElement().querySelector('.missing')).toBeNull();
  });
});
