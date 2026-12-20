import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageMessageComponent } from './page-message.component';

@Component({
  template: `
    <vt-page-message icon="work" heading="Nothing here" [text]="text()">
      <button type="button">Try again</button>
    </vt-page-message>
  `,
  imports: [PageMessageComponent],
})
class HostComponent {
  readonly text = signal<string | null>('Come back later');
}

describe('PageMessageComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  it('shows the icon, the heading and the text', () => {
    expect(getElement().querySelector('mat-icon')?.textContent?.trim()).toBe('work');
    expect(getElement().querySelector('.heading')?.textContent?.trim()).toBe('Nothing here');
    expect(getElement().querySelector('.text')?.textContent?.trim()).toBe('Come back later');
  });

  it('shows the projected action', () => {
    expect(getElement().querySelector('vt-page-message button')?.textContent?.trim()).toBe(
      'Try again',
    );
  });

  it('leaves no empty paragraph when there is no text', async () => {
    fixture.componentInstance.text.set(null);
    await fixture.whenStable();

    expect(getElement().querySelector('.text')).toBeNull();
  });
});
