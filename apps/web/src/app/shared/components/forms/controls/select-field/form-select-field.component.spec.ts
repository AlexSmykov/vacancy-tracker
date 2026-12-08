import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form, required } from '@angular/forms/signals';
import { FormSelectFieldComponent } from './form-select-field.component';
import { FormSelectOption } from './form-select-field.type';

@Component({
  template: `<vt-form-select-field label="Source" [field]="form.source" [options]="options" />`,
  imports: [FormSelectFieldComponent],
})
class HostComponent {
  readonly options: FormSelectOption<string>[] = [
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'telegram', label: 'Telegram' },
  ];

  readonly value = signal<{ source: string | null }>({ source: null });

  readonly form = form(this.value, (path) => {
    required(path.source, { message: 'Choose a source' });
  });
}

describe('FormSelectFieldComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getSelect(): HTMLElement {
    return getElement().querySelector('mat-select') as HTMLElement;
  }

  function getOptions(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);

    await fixture.whenStable();
  });

  it('renders the label and the options', async () => {
    getSelect().click();
    await fixture.whenStable();

    expect(getElement().querySelector('mat-label')?.textContent).toBe('Source');
    expect(getOptions().map((option) => option.textContent?.trim())).toEqual([
      'LinkedIn',
      'Telegram',
    ]);
  });

  it('shows the label of the value from the form model', async () => {
    fixture.componentInstance.value.set({ source: 'telegram' });
    await fixture.whenStable();

    expect(getSelect().textContent?.trim()).toBe('Telegram');
  });

  it('writes the chosen option to the form model', async () => {
    getSelect().click();
    await fixture.whenStable();

    getOptions()[0].click();
    await fixture.whenStable();

    expect(fixture.componentInstance.value()).toEqual({ source: 'linkedin' });
  });

  it('shows the error from the form schema after the field is touched', async () => {
    expect(getElement().querySelector('mat-error')).toBeNull();

    getSelect().dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(getElement().querySelector('mat-error')?.textContent).toBe('Choose a source');
  });
});
