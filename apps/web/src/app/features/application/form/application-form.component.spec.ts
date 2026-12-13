import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ApplicationDto, SOURCE_CODES } from '@vacancy-tracker/core';
import { of } from 'rxjs';
import { CompanyApiService } from '../../../core/api/company/company-api.service';
import ApplicationFormComponent from './application-form.component';
import { ApplicationForm, ApplicationFormDraft } from './application-form.type';
import { ApplicationFormActions } from './store/application-form.actions';
import { applicationFormFeature, ApplicationFormState } from './store/application-form.reducer';

const APPLICATION_ID = 'application-1';
const CREATED_AT = Date.UTC(2026, 11, 1, 10);

const application: ApplicationDto = {
  id: APPLICATION_ID,
  position: 'Frontend Developer',
  status: 'applied',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'Asked about relocation',
  company: { id: 'company-1', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.linkedin,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  editedBy: { type: 'user', tokenName: null },
  rejectReasonCode: null,
  rejectComment: null,
};

const draft: ApplicationFormDraft = {
  position: '  Backend Developer ',
  company: { id: 'company-2', name: 'Globex', logoUrl: null },
  vacancyLink: ' https://example.com/backend ',
  sourceCode: SOURCE_CODES.telegram,
  resumeLink: '',
  note: '  ',
};

const submitted: ApplicationForm = {
  position: 'Backend Developer',
  company: { id: 'company-2', name: 'Globex', logoUrl: null },
  vacancyLink: 'https://example.com/backend',
  sourceCode: SOURCE_CODES.telegram,
  resumeLink: null,
  note: null,
};

const emptyState: ApplicationFormState = { application: null, loading: false };

describe('ApplicationFormComponent', () => {
  let fixture: ComponentFixture<ApplicationFormComponent>;
  let component: ApplicationFormComponent;
  let store: MockStore;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getButton(text: string): HTMLButtonElement | undefined {
    return Array.from(document.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    );
  }

  function getFieldValues(): string[] {
    return Array.from(getElement().querySelectorAll('input, textarea'), (field) =>
      (field as HTMLInputElement).value.trim(),
    );
  }

  function submitForm(): void {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  async function setState(changes: Partial<ApplicationFormState>): Promise<void> {
    store.setState({ [applicationFormFeature.name]: { ...emptyState, ...changes } });
    await fixture.whenStable();
  }

  async function createComponent(applicationId?: string): Promise<void> {
    fixture = TestBed.createComponent(ApplicationFormComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('applicationId', applicationId);

    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApplicationFormComponent],
      providers: [
        provideRouter([]),
        provideMockStore({ initialState: { [applicationFormFeature.name]: emptyState } }),
        {
          provide: CompanyApiService,
          useValue: { search: () => of({ items: [], total: 0, page: 1, pageSize: 10 }) },
        },
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');
  });

  describe('new application', () => {
    beforeEach(async () => {
      await createComponent();
    });

    it('opens an empty form', () => {
      expect(store.dispatch).toHaveBeenCalledTimes(1);
      expect(store.dispatch).toHaveBeenCalledWith(ApplicationFormActions.opened({ id: null }));
      expect(getElement().querySelector('h1')?.textContent?.trim()).toBe('New application');
      expect(getFieldValues()).toEqual(['', '', '', '', '']);
      expect(getButton('Delete')).toBeUndefined();
    });

    it('links back to the list', () => {
      expect(getElement().querySelector('.back')?.getAttribute('href')).toBe('/application/list');
    });

    it('shows the field errors and does not create while the form is invalid', async () => {
      submitForm();
      await fixture.whenStable();

      const errors = Array.from(getElement().querySelectorAll('mat-error'), (item) =>
        item.textContent?.trim(),
      );

      expect(errors).toEqual([
        'Position is required',
        'Choose a company',
        'Vacancy link is required',
        'Choose a source',
      ]);
      expect(store.dispatch).toHaveBeenCalledTimes(1);
    });

    it('rejects a link without a protocol', () => {
      component.form().value.set({ ...draft, vacancyLink: 'example.com', resumeLink: 'cv.pdf' });

      const message = 'Enter a link that starts with http:// or https://';

      expect(component.form.vacancyLink().errors()[0]?.message).toBe(message);
      expect(component.form.resumeLink().errors()[0]?.message).toBe(message);
    });

    it('creates an application with trimmed texts and empty fields as null', async () => {
      component.form().value.set(draft);
      submitForm();

      await vi.waitFor(() =>
        expect(store.dispatch).toHaveBeenLastCalledWith(
          ApplicationFormActions.createClicked({ application: submitted }),
        ),
      );
    });

    it('blocks the button while the request is in flight', async () => {
      await setState({ loading: true });

      expect(getButton('Create')?.disabled).toBe(true);
      expect(getElement().querySelector('mat-progress-bar')).not.toBeNull();
    });
  });

  describe('existing application', () => {
    beforeEach(async () => {
      await createComponent(APPLICATION_ID);
    });

    it('asks to load the application', () => {
      expect(store.dispatch).toHaveBeenCalledTimes(1);
      expect(store.dispatch).toHaveBeenCalledWith(
        ApplicationFormActions.opened({ id: APPLICATION_ID }),
      );
    });

    it('fills the form with the loaded application', async () => {
      await setState({ application });

      expect(getElement().querySelector('h1')?.textContent?.trim()).toBe('Edit application');
      expect(getFieldValues()).toEqual([
        'Frontend Developer',
        'Acme',
        'https://example.com/vacancy',
        '',
        'Asked about relocation',
      ]);
      expect(getElement().querySelector('mat-select')?.textContent?.trim()).toBe('LinkedIn');
    });

    it('links back to the page of the application', async () => {
      await setState({ application });

      expect(getElement().querySelector('.back')?.getAttribute('href')).toBe(
        '/application/application-1',
      );
    });

    it('saves the changed application', async () => {
      await setState({ application });

      component.form().value.set(draft);
      submitForm();

      await vi.waitFor(() =>
        expect(store.dispatch).toHaveBeenLastCalledWith(
          ApplicationFormActions.updateClicked({ id: APPLICATION_ID, application: submitted }),
        ),
      );
    });

    it('deletes the application after confirmation', async () => {
      await setState({ application });

      getButton('Delete')?.click();
      await fixture.whenStable();

      expect(document.querySelector('mat-dialog-container h2')?.textContent).toBe(
        'Delete application?',
      );

      Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button'))
        .find((button) => button.textContent?.trim() === 'Delete')
        ?.click();

      await vi.waitFor(() =>
        expect(store.dispatch).toHaveBeenLastCalledWith(
          ApplicationFormActions.deleteClicked({ id: APPLICATION_ID }),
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

    it('says that the application is not found when nothing is loaded', () => {
      expect(getElement().querySelector('.missing')?.textContent).toContain(
        'Application not found',
      );
      expect(getElement().querySelector('form')).toBeNull();
    });

    it('shows the form while the application is being loaded', async () => {
      await setState({ loading: true });

      expect(getElement().querySelector('.missing')).toBeNull();
      expect(getElement().querySelector('form')).not.toBeNull();
    });
  });
});
