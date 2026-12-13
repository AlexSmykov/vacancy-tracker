import { Clipboard } from '@angular/cdk/clipboard';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationService } from '../../../core/services/notification.service';
import { CopyFieldComponent } from './copy-field.component';

@Component({
  template: `
    <vt-copy-field subject="Token" [value]="value" [shownValue]="shownValue()" [masked]="masked()">
      <button class="extra" type="button">Show</button>
    </vt-copy-field>
  `,
  imports: [CopyFieldComponent],
})
class HostComponent {
  readonly value = 'vt_token';
  readonly shownValue = signal<string | null>(null);
  readonly masked = signal(false);
}

describe('CopyFieldComponent', () => {
  const clipboardMock = { copy: vi.fn() };
  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };
  let fixture: ComponentFixture<HostComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getValue(): HTMLElement | null {
    return getElement().querySelector<HTMLElement>('.value');
  }

  function clickCopy(): void {
    getElement().querySelector<HTMLButtonElement>('button[matButton]')?.click();
  }

  beforeEach(async () => {
    clipboardMock.copy.mockReset().mockReturnValue(true);
    notificationServiceMock.showSuccess.mockReset();
    notificationServiceMock.showError.mockReset();

    TestBed.configureTestingModule({
      providers: [
        { provide: Clipboard, useValue: clipboardMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    });

    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  it('shows the value and the content put next to it', () => {
    expect(getValue()?.textContent).toBe('vt_token');
    expect(getValue()?.classList).not.toContain('masked');
    expect(getElement().querySelector('.field .extra')).not.toBeNull();
  });

  it('shows another text instead of the value on demand', async () => {
    fixture.componentInstance.shownValue.set('••••');
    fixture.componentInstance.masked.set(true);
    await fixture.whenStable();

    expect(getValue()?.textContent).toBe('••••');
    expect(getValue()?.classList).toContain('masked');
  });

  it('copies the real value while another text is shown and tells about it', async () => {
    fixture.componentInstance.shownValue.set('••••');
    await fixture.whenStable();

    clickCopy();

    expect(clipboardMock.copy).toHaveBeenCalledWith('vt_token');
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Token copied');
  });

  it('tells when the value could not be copied', () => {
    clipboardMock.copy.mockReturnValue(false);

    clickCopy();

    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
    expect(notificationServiceMock.showError).toHaveBeenCalled();
  });
});
