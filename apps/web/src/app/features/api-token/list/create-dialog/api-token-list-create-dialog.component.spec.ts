import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { ApiTokenListCreateDialogComponent } from './api-token-list-create-dialog.component';

describe('ApiTokenListCreateDialogComponent', () => {
  const dialogRefMock = { close: vi.fn() };
  let fixture: ComponentFixture<ApiTokenListCreateDialogComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function typeName(text: string): Promise<void> {
    const input = getElement().querySelector('input') as HTMLInputElement;

    input.value = text;
    input.dispatchEvent(new Event('input'));

    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    getElement().querySelector('form')?.dispatchEvent(new Event('submit'));

    await fixture.whenStable();
  }

  beforeEach(async () => {
    dialogRefMock.close.mockReset();

    await TestBed.configureTestingModule({
      imports: [ApiTokenListCreateDialogComponent],
      providers: [{ provide: MatDialogRef, useValue: dialogRefMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(ApiTokenListCreateDialogComponent);

    await fixture.whenStable();
  });

  it('closes with the trimmed name', async () => {
    await typeName('  Claude ');
    await submit();

    await vi.waitFor(() => expect(dialogRefMock.close).toHaveBeenCalledWith({ name: 'Claude' }));
  });

  it('stays open without a name', async () => {
    await submit();

    expect(dialogRefMock.close).not.toHaveBeenCalled();
    expect(getElement().textContent).toContain('Name is required');
  });

  it('stays open when the name is only spaces', async () => {
    await typeName('   ');
    await submit();

    expect(dialogRefMock.close).not.toHaveBeenCalled();
    expect(getElement().textContent).toContain('Name is required');
  });
});
