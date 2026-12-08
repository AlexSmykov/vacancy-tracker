import { Component, computed, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'vt-form-text-field',
  templateUrl: './form-text-field.component.html',
  styleUrl: './form-text-field.component.scss',
  imports: [FormField, MatFormFieldModule, MatInputModule],
})
export class FormTextFieldComponent {
  readonly field = input.required<FieldTree<string>>();
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password' | 'url'>('text');
  readonly autocomplete = input<string>();
  readonly multiline = input(false);

  readonly errorMessage = computed(() => this.field()().errors()[0]?.message ?? null);
}
