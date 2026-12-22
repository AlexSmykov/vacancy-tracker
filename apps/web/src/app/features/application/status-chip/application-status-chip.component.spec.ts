import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { APPLICATION_STATUS_CODES, ApplicationStatus } from '@vacancy-tracker/core';
import { ApplicationStatusChipComponent } from './application-status-chip.component';

@Component({
  template: `<vt-application-status-chip [status]="status()" />`,
  imports: [ApplicationStatusChipComponent],
})
class HostComponent {
  readonly status = signal<ApplicationStatus>(APPLICATION_STATUS_CODES.found);
}

describe('ApplicationStatusChipComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function getChip(): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector(
      'vt-application-status-chip',
    ) as HTMLElement;
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  it('shows the label of the status', () => {
    expect(getChip().textContent?.trim()).toBe('Found');
  });

  it('follows the status with its label and its colour', async () => {
    fixture.componentInstance.status.set(APPLICATION_STATUS_CODES.rejected);
    await fixture.whenStable();

    expect(getChip().textContent?.trim()).toBe('Rejected');
    expect(getChip().classList.contains('rejected')).toBe(true);
    expect(getChip().classList.contains('found')).toBe(false);
  });
});
