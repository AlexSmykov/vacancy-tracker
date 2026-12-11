import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageHeaderComponent } from './page-header.component';

@Component({
  template: `
    <vt-page-header [backLink]="backLink()">
      Board
      <span vtPageHeaderSubtitle>Five columns</span>
      <button vtPageHeaderActions type="button">New</button>
    </vt-page-header>
  `,
  imports: [PageHeaderComponent],
})
class HostComponent {
  readonly backLink = signal<string[] | null>(null);
}

describe('PageHeaderComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });

    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  it('puts the content into the title, the subtitle and the actions', () => {
    expect(getElement().querySelector('h1')?.textContent?.trim()).toBe('Board');
    expect(getElement().querySelector('.subtitle')?.textContent?.trim()).toBe('Five columns');
    expect(getElement().querySelector('.actions button')?.textContent).toBe('New');
  });

  it('has no back button without a link', () => {
    expect(getElement().querySelector('.back')).toBeNull();
  });

  it('leads back by the given link', async () => {
    fixture.componentInstance.backLink.set(['/', 'application', 'list']);
    await fixture.whenStable();

    const back = getElement().querySelector('.back');

    expect(back?.getAttribute('href')).toBe('/application/list');
    expect(back?.getAttribute('aria-label')).toBe('Back');
  });
});
