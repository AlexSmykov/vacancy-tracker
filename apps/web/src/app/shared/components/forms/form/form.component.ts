import { Component, input } from '@angular/core';
import { FieldTree, FormRoot } from '@angular/forms/signals';

@Component({
  selector: 'vt-form',
  templateUrl: './form.component.html',
  styleUrl: './form.component.scss',
  imports: [FormRoot],
})
export class FormComponent<T> {
  readonly form = input.required<FieldTree<T>>();
}
