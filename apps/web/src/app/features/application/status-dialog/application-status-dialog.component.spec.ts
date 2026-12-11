import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ApplicationStatusDialogComponent } from './application-status-dialog.component';
import { ApplicationStatusDialogData } from './application-status-dialog.type';

describe('ApplicationStatusDialogComponent', () => {
  const dialogRefMock = { close: vi.fn() };
  let fixture: ComponentFixture<ApplicationStatusDialogComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function createComponent(data: ApplicationStatusDialogData): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [ApplicationStatusDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRefMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplicationStatusDialogComponent);

    await fixture.whenStable();
  }

  function getSelects(): HTMLElement[] {
    return Array.from(getElement().querySelectorAll<HTMLElement>('mat-select'));
  }

  function getOptions(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
  }

  async function openSelect(index: number): Promise<void> {
    getSelects()[index].click();

    await fixture.whenStable();
  }

  async function choose(index: number, text: string): Promise<void> {
    await openSelect(index);

    getOptions()
      .find((option) => option.textContent?.trim() === text)
      ?.click();

    await fixture.whenStable();
  }

  async function typeComment(text: string): Promise<void> {
    const textarea = getElement().querySelector('textarea') as HTMLTextAreaElement;

    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));

    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));

    await fixture.whenStable();
  }

  beforeEach(() => {
    dialogRefMock.close.mockReset();
  });

  it('offers every status except the current one', async () => {
    await createComponent({ currentStatus: 'applied', targetStatus: null });

    await openSelect(0);

    expect(getOptions().map((option) => option.textContent?.trim())).toEqual([
      'Found',
      'Interview',
      'Offer',
      'Rejected',
    ]);
  });

  it('closes with the chosen status and the trimmed comment', async () => {
    await createComponent({ currentStatus: 'found', targetStatus: null });

    await choose(0, 'Applied');
    await typeComment('  Sent CV ');
    await submit();

    await vi.waitFor(() =>
      expect(dialogRefMock.close).toHaveBeenCalledWith({
        status: 'applied',
        rejectReasonCode: null,
        comment: 'Sent CV',
      }),
    );
  });

  it('stays open until a status is chosen', async () => {
    await createComponent({ currentStatus: 'found', targetStatus: null });

    await submit();

    expect(dialogRefMock.close).not.toHaveBeenCalled();
    expect(getElement().textContent).toContain('Choose a status');
  });

  it('asks for the reject reason only when the status is rejected', async () => {
    await createComponent({ currentStatus: 'found', targetStatus: null });

    expect(getSelects()).toHaveLength(1);

    await choose(0, 'Rejected');

    expect(getSelects()).toHaveLength(2);
  });

  it('stays open when the rejection has no reason', async () => {
    await createComponent({ currentStatus: 'found', targetStatus: 'rejected' });

    await submit();

    expect(dialogRefMock.close).not.toHaveBeenCalled();
    expect(getElement().textContent).toContain('Choose a reason');
  });

  it('closes with the reject reason when the target status is rejected', async () => {
    await createComponent({ currentStatus: 'interview', targetStatus: 'rejected' });

    await choose(1, 'No response');
    await submit();

    await vi.waitFor(() =>
      expect(dialogRefMock.close).toHaveBeenCalledWith({
        status: 'rejected',
        rejectReasonCode: 'noResponse',
        comment: null,
      }),
    );
  });
});
