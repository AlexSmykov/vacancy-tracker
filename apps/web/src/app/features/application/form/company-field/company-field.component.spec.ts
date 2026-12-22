import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form, required } from '@angular/forms/signals';
import { CompanyDto, FILTER_TYPE_CODES, PageDto } from '@vacancy-tracker/core';
import { of, throwError } from 'rxjs';
import { CompanyApiService } from '../../../../core/api/company/company-api.service';
import { CompanyFieldComponent } from './company-field.component';

const acme: CompanyDto = { id: 'company-1', name: 'Acme', logoUrl: null };
const umbrella: CompanyDto = { id: 'company-2', name: 'Umbrella', logoUrl: null };

function toPage(items: CompanyDto[]): PageDto<CompanyDto> {
  return { items, total: items.length, page: 1, pageSize: 10 };
}

@Component({
  template: `<vt-company-field [field]="form.company" />`,
  imports: [CompanyFieldComponent],
})
class HostComponent {
  readonly value = signal<{ company: CompanyDto | null }>({ company: null });

  readonly form = form(this.value, (path) => {
    required(path.company, { message: 'Choose a company' });
  });
}

describe('CompanyFieldComponent', () => {
  const companyApiServiceMock = { search: vi.fn(), create: vi.fn() };
  let fixture: ComponentFixture<HostComponent>;

  function getInput(): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
  }

  function getOptions(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
  }

  function getOptionTexts(): string[] {
    return getOptions().map((option) => option.textContent?.trim() ?? '');
  }

  async function type(text: string): Promise<void> {
    getInput().focus();
    getInput().value = text;
    getInput().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function typeAndWaitForSearch(text: string): Promise<void> {
    await type(text);
    await vi.waitFor(() =>
      expect(companyApiServiceMock.search).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filters: [{ field: 'name', type: FILTER_TYPE_CODES.Like, value: text }],
        }),
      ),
    );
    await fixture.whenStable();
  }

  async function chooseOption(text: string): Promise<void> {
    getOptions()
      .find((option) => option.textContent?.trim() === text)
      ?.click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    companyApiServiceMock.search.mockReset().mockReturnValue(of(toPage([])));
    companyApiServiceMock.create.mockReset();

    TestBed.configureTestingModule({
      providers: [{ provide: CompanyApiService, useValue: companyApiServiceMock }],
    });

    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  it('shows the name of the chosen company', async () => {
    fixture.componentInstance.value.set({ company: acme });
    await fixture.whenStable();

    expect(getInput().value).toBe('Acme');
  });

  it('offers the found companies and a new one with the typed name', async () => {
    companyApiServiceMock.search.mockReturnValue(of(toPage([acme])));

    await typeAndWaitForSearch('ac');

    expect(getOptionTexts()).toEqual(['Acme', 'Create “ac”']);
  });

  it('does not offer to create a company that already exists', async () => {
    companyApiServiceMock.search.mockReturnValue(of(toPage([acme])));

    await typeAndWaitForSearch('Acme');

    expect(getOptionTexts()).toEqual(['Acme']);
  });

  it('writes the chosen company to the form model', async () => {
    companyApiServiceMock.search.mockReturnValue(of(toPage([acme])));

    await typeAndWaitForSearch('ac');
    await chooseOption('Acme');

    expect(fixture.componentInstance.value()).toEqual({ company: acme });
    expect(getInput().value).toBe('Acme');
  });

  it('clears the chosen company when the text no longer matches it', async () => {
    fixture.componentInstance.value.set({ company: acme });
    await fixture.whenStable();

    await type('Acm');

    expect(fixture.componentInstance.value()).toEqual({ company: null });
    expect(getInput().value).toBe('Acm');
  });

  it('creates a company with the typed name and chooses it', async () => {
    companyApiServiceMock.create.mockReturnValue(of(umbrella));

    await typeAndWaitForSearch('Umbrella');
    await chooseOption('Create “Umbrella”');

    expect(companyApiServiceMock.create).toHaveBeenCalledWith({ name: 'Umbrella', logoUrl: null });
    expect(fixture.componentInstance.value()).toEqual({ company: umbrella });
  });

  it('offers the created company instead of creating it again', async () => {
    companyApiServiceMock.create.mockReturnValue(of(umbrella));

    await typeAndWaitForSearch('Umbrella');
    await chooseOption('Create “Umbrella”');

    getInput().click();
    await fixture.whenStable();

    expect(getOptionTexts()).toEqual(['Umbrella']);
  });

  it('leaves the field empty when the company is not created', async () => {
    companyApiServiceMock.create.mockReturnValue(throwError(() => new Error('conflict')));

    await typeAndWaitForSearch('Umbrella');
    await chooseOption('Create “Umbrella”');

    expect(fixture.componentInstance.value()).toEqual({ company: null });
    expect(getInput().disabled).toBe(false);
  });

  it('shows the error from the form schema after the field is touched', async () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('mat-error')).toBeNull();

    getInput().dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(element.querySelector('mat-error')?.textContent).toBe('Choose a company');
  });
});
