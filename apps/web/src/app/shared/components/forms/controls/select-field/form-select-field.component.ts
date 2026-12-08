import { Component, computed, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { FormSelectOption } from './form-select-field.type';

@Component({
  selector: 'vt-form-select-field',
  templateUrl: './form-select-field.component.html',
  styleUrl: './form-select-field.component.scss',
  imports: [FormField, MatFormFieldModule, MatSelectModule],
})
export class FormSelectFieldComponent {
  readonly field = input.required<FieldTree<string | null>>();
  readonly label = input.required<string>();
  readonly options = input.required<FormSelectOption<string>[]>();

  readonly errorMessage = computed(() => this.field()().errors()[0]?.message ?? null);
}
