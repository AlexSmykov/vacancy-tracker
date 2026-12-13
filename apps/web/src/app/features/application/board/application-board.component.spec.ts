import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ApplicationDto, ApplicationStatus, SOURCE_CODES } from '@vacancy-tracker/core';
import ApplicationBoardComponent from './application-board.component';
import { ApplicationBoardPageActions } from './store/application-board.actions';
import { applicationBoardFeature, ApplicationBoardState } from './store/application-board.reducer';

const application: ApplicationDto = {
  id: 'application-1',
  position: 'Frontend Developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  company: { id: 'company-1', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.linkedin,
  createdAt: Date.UTC(2026, 11, 1, 10),
  updatedAt: Date.UTC(2026, 11, 1, 10),
  editedBy: { type: 'user', tokenName: null },
  rejectReasonCode: null,
  rejectComment: null,
};

const interview: ApplicationDto = {
  ...application,
  id: 'application-2',
  position: 'Angular Developer',
  status: 'interview',
  company: { id: 'company-2', name: 'Globex', logoUrl: null },
};

const state: ApplicationBoardState = { items: [application, interview], loading: false };

describe('ApplicationBoardComponent', () => {
  let fixture: ComponentFixture<ApplicationBoardComponent>;
  let component: ApplicationBoardComponent;
  let store: MockStore;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getColumns(): string[][] {
    return Array.from(getElement().querySelectorAll('.column'), (column) => [
      column.querySelector('.column-title')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      ...Array.from(
        column.querySelectorAll('.position'),
        (position) => position.textContent?.trim() ?? '',
      ),
    ]);
  }

  function getButton(text: string): HTMLButtonElement | undefined {
    return Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    );
  }

  function drop(dropped: ApplicationDto, status: ApplicationStatus): void {
    component.drop({
      item: { data: dropped },
      container: { data: status },
    } as CdkDragDrop<ApplicationStatus, ApplicationStatus, ApplicationDto>);
  }

  async function setState(changes: Partial<ApplicationBoardState>): Promise<void> {
    store.setState({ [applicationBoardFeature.name]: { ...state, ...changes } });
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApplicationBoardComponent],
      providers: [
        provideRouter([]),
        provideMockStore({ initialState: { [applicationBoardFeature.name]: state } }),
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');

    fixture = TestBed.createComponent(ApplicationBoardComponent);
    component = fixture.componentInstance;

    await fixture.whenStable();
  });

  it('asks for the applications when the page opens', () => {
    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(ApplicationBoardPageActions.opened());
  });

  it('shows a column for every status with its applications and their count', () => {
    expect(getColumns()).toEqual([
      ['Found 1', 'Frontend Developer'],
      ['Applied 0'],
      ['Interview 1', 'Angular Developer'],
      ['Offer 0'],
      ['Rejected 0'],
    ]);
  });

  it('shows the company and the source on a card and links the card to the application page', () => {
    const card = getElement().querySelector('.card');

    expect(card?.querySelector('.company')?.textContent).toBe('Acme');
    expect(card?.querySelector('.meta')?.textContent).toContain('LinkedIn');
    expect(card?.getAttribute('href')).toBe('/application/application-1');
  });

  it('links to the form of a new application', () => {
    const links = Array.from(getElement().querySelectorAll('vt-page-header a'), (link) =>
      link.getAttribute('href'),
    );

    expect(links).toEqual(['/application/new']);
  });

  it('shows the progress bar while loading', async () => {
    await setState({ loading: true });

    expect(getElement().querySelector('mat-progress-bar')).not.toBeNull();
  });

  it('changes the status when a card is dropped into another column', () => {
    drop(application, 'applied');

    expect(store.dispatch).toHaveBeenLastCalledWith(
      ApplicationBoardPageActions.statusChangeRequested({
        id: 'application-1',
        change: { status: 'applied', rejectReasonCode: null, comment: null },
      }),
    );
  });

  it('does nothing when a card is dropped back into its column', () => {
    drop(application, 'found');

    expect(store.dispatch).toHaveBeenCalledTimes(1);
  });

  it('asks for the reject reason before moving a card to the rejected column', async () => {
    drop(application, 'rejected');
    await fixture.whenStable();

    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(document.querySelector('mat-dialog-container mat-select')?.textContent?.trim()).toBe(
      'Rejected',
    );

    document.querySelectorAll<HTMLElement>('mat-dialog-container mat-select')[1].click();
    await fixture.whenStable();

    Array.from(document.querySelectorAll<HTMLElement>('mat-option'))
      .find((option) => option.textContent?.trim() === 'No response')
      ?.click();
    await fixture.whenStable();

    getButton('Save')?.click();

    await vi.waitFor(() =>
      expect(store.dispatch).toHaveBeenLastCalledWith(
        ApplicationBoardPageActions.statusChangeRequested({
          id: 'application-1',
          change: { status: 'rejected', rejectReasonCode: 'noResponse', comment: null },
        }),
      ),
    );
  });

  it('leaves the card in its column when the reject reason is cancelled', async () => {
    drop(application, 'rejected');
    await fixture.whenStable();

    getButton('Cancel')?.click();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());

    expect(store.dispatch).toHaveBeenCalledTimes(1);
  });
});
