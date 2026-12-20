import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import NotFoundComponent from './not-found.component';

describe('NotFoundComponent', () => {
  let fixture: ComponentFixture<NotFoundComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    await fixture.whenStable();
  });

  it('says that the page is not found', () => {
    expect(getElement().querySelector('.heading')?.textContent?.trim()).toBe('Page not found');
  });

  it('offers the way back to the main page', () => {
    const link = getElement().querySelector('a');

    expect(link?.textContent?.trim()).toBe('Go to the board');
    expect(link?.getAttribute('href')).toBe('/');
  });
});
