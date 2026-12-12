import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VisibilityToggleComponent } from './visibility-toggle.component';

@Component({
  template: `<vt-visibility-toggle subject="token" [(visible)]="isVisible" />`,
  imports: [VisibilityToggleComponent],
})
class HostComponent {
  readonly isVisible = signal(false);
}

describe('VisibilityToggleComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function getButton(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);

    await fixture.whenStable();
  });

  it('offers to show the hidden value', () => {
    expect(getButton().getAttribute('aria-label')).toBe('Show token');
    expect(getButton().getAttribute('aria-pressed')).toBe('false');
    expect(getButton().textContent?.trim()).toBe('visibility');
  });

  it('reports that the value should be shown', async () => {
    getButton().click();
    await fixture.whenStable();

    expect(fixture.componentInstance.isVisible()).toBe(true);
    expect(getButton().getAttribute('aria-label')).toBe('Hide token');
    expect(getButton().getAttribute('aria-pressed')).toBe('true');
    expect(getButton().textContent?.trim()).toBe('visibility_off');
  });

  it('follows the value set from the outside', async () => {
    fixture.componentInstance.isVisible.set(true);
    await fixture.whenStable();

    expect(getButton().getAttribute('aria-label')).toBe('Hide token');
  });

  it('does not submit the form around it', () => {
    expect(getButton().type).toBe('button');
  });
});
