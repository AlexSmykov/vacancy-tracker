import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form, required } from '@angular/forms/signals';
import { FormTextFieldComponent } from './form-text-field.component';

@Component({
  template: `<vt-form-text-field
    label="Email"
    type="email"
    autocomplete="email"
    [field]="form.email"
  />`,
  imports: [FormTextFieldComponent],
})
class HostComponent {
  readonly value = signal({ email: '' });

  readonly form = form(this.value, (path) => {
    required(path.email, { message: 'Email is required' });
  });
}

describe('FormTextFieldComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getInput(): HTMLInputElement {
    return getElement().querySelector('input') as HTMLInputElement;
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);

    await fixture.whenStable();
  });

  it('renders the label and the input attributes', () => {
    expect(getElement().querySelector('mat-label')?.textContent).toBe('Email');
    expect(getInput().type).toBe('email');
    expect(getInput().getAttribute('autocomplete')).toBe('email');
  });

  it('renders a textarea for a multiline field', async () => {
    const textFixture = TestBed.createComponent(FormTextFieldComponent);

    textFixture.componentRef.setInput('field', fixture.componentInstance.form.email);
    textFixture.componentRef.setInput('label', 'Note');
    textFixture.componentRef.setInput('multiline', true);
    await textFixture.whenStable();

    const element = textFixture.nativeElement as HTMLElement;

    expect(element.querySelector('textarea')).not.toBeNull();
    expect(element.querySelector('input')).toBeNull();
  });

  it('has no visibility toggle for a regular field', () => {
    expect(getElement().querySelector('vt-visibility-toggle')).toBeNull();
  });

  it('hides a password and shows it on demand', async () => {
    const passwordFixture = TestBed.createComponent(FormTextFieldComponent);

    passwordFixture.componentRef.setInput('field', fixture.componentInstance.form.email);
    passwordFixture.componentRef.setInput('label', 'Password');
    passwordFixture.componentRef.setInput('type', 'password');
    await passwordFixture.whenStable();

    const element = passwordFixture.nativeElement as HTMLElement;
    const input = element.querySelector('input') as HTMLInputElement;

    expect(input.type).toBe('password');

    element.querySelector<HTMLButtonElement>('[aria-label="Show password"]')?.click();
    await passwordFixture.whenStable();

    expect(input.type).toBe('text');

    element.querySelector<HTMLButtonElement>('[aria-label="Hide password"]')?.click();
    await passwordFixture.whenStable();

    expect(input.type).toBe('password');
  });

  it('writes the typed value to the form model', async () => {
    getInput().value = 'user@example.com';
    getInput().dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(fixture.componentInstance.value()).toEqual({ email: 'user@example.com' });
  });

  it('shows the error from the form schema after the field is touched', async () => {
    expect(getElement().querySelector('mat-error')).toBeNull();

    getInput().dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(getElement().querySelector('mat-error')?.textContent).toBe('Email is required');
  });
});
