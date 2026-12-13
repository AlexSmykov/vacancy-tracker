import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EditorDto } from '@vacancy-tracker/core';
import { EditedByComponent } from './edited-by.component';

describe('EditedByComponent', () => {
  let fixture: ComponentFixture<EditedByComponent>;

  async function render(editor: EditorDto): Promise<string> {
    fixture.componentRef.setInput('editor', editor);
    await fixture.whenStable();

    return (fixture.nativeElement as HTMLElement).textContent?.trim() ?? '';
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(EditedByComponent);
  });

  it('names the API token that made the change', async () => {
    await expect(render({ type: 'apiToken', tokenName: 'Claude' })).resolves.toBe(
      'via API token "Claude"',
    );
  });

  it('shows nothing when the user made the change', async () => {
    await expect(render({ type: 'user', tokenName: null })).resolves.toBe('');
  });

  it('follows the change of the editor', async () => {
    await render({ type: 'apiToken', tokenName: 'Claude' });

    await expect(render({ type: 'user', tokenName: null })).resolves.toBe('');
  });
});
