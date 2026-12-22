import { Component, computed, input } from '@angular/core';
import { EDITOR_TYPE_CODES, EditorDto } from '@vacancy-tracker/core';

@Component({
  selector: 'vt-edited-by',
  templateUrl: './edited-by.component.html',
  styleUrl: './edited-by.component.scss',
})
export class EditedByComponent {
  readonly editor = input.required<EditorDto>();

  readonly tokenName = computed(() => {
    const editor = this.editor();

    return editor.type === EDITOR_TYPE_CODES.apiToken ? editor.tokenName : null;
  });
}
