import { Component, computed, input, signal } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { VisibilityToggleComponent } from '../../../visibility-toggle/visibility-toggle.component';

@Component({
  selector: 'vt-form-text-field',
  templateUrl: './form-text-field.component.html',
  styleUrl: './form-text-field.component.scss',
  imports: [FormField, MatFormFieldModule, MatInputModule, VisibilityToggleComponent],
})
export class FormTextFieldComponent {
  readonly field = input.required<FieldTree<string>>();
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password' | 'url'>('text');
  readonly autocomplete = input<string>();
  readonly inputmode = input<'text' | 'numeric'>();
  readonly multiline = input(false);

  readonly isValueVisible = signal(false);

  readonly isPassword = computed(() => this.type() === 'password');
  readonly inputType = computed(() =>
    this.isPassword() && this.isValueVisible() ? 'text' : this.type(),
  );
  readonly errorMessage = computed(() => this.field()().errors()[0]?.message ?? null);
}
