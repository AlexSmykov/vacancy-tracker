import { Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Store } from '@ngrx/store';
import {
  applyTextLengthValidators,
  applyTextValidators,
  applyUrlValidators,
} from '../../../core/utils/form-validators.utils';
import { FormComponent } from '../../../shared/components/forms/form/form.component';
import { FormSelectFieldComponent } from '../../../shared/components/forms/controls/select-field/form-select-field.component';
import { FormTextFieldComponent } from '../../../shared/components/forms/controls/text-field/form-text-field.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SOURCE_OPTIONS } from '../application.consts';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationDetailsRouteLink,
  getApplicationRouteLink,
} from '../application.link';
import { toApplicationForm, toApplicationFormDraft } from './application-form.utils';
import { CompanyFieldComponent } from './company-field/company-field.component';
import { ApplicationFormActions } from './store/application-form.actions';
import { applicationFormFeature } from './store/application-form.reducer';

@Component({
  selector: 'vt-application-form',
  templateUrl: './application-form.component.html',
  styleUrl: './application-form.component.scss',
  imports: [
    MatButtonModule,
    MatProgressBarModule,
    FormComponent,
    FormTextFieldComponent,
    FormSelectFieldComponent,
    CompanyFieldComponent,
    PageHeaderComponent,
  ],
})
export default class ApplicationFormComponent {
  readonly #store = inject(Store);

  readonly applicationId = input<string>();

  readonly listLink = getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list);
  readonly sourceOptions = SOURCE_OPTIONS;

  readonly application = this.#store.selectSignal(applicationFormFeature.selectApplication);
  readonly loading = this.#store.selectSignal(applicationFormFeature.selectLoading);

  readonly backLink = computed(() => {
    const id = this.applicationId();

    return id ? getApplicationDetailsRouteLink(id) : this.listLink;
  });

  readonly isMissing = computed(
    () => this.applicationId() !== undefined && !this.application() && !this.loading(),
  );

  readonly #draft = linkedSignal(() => toApplicationFormDraft(this.application()));

  readonly form = form(
    this.#draft,
    (path) => {
      applyTextValidators(path.position, 'Position');
      required(path.company, { message: 'Choose a company' });
      required(path.vacancyLink, { message: 'Vacancy link is required' });
      applyUrlValidators(path.vacancyLink);
      required(path.sourceCode, { message: 'Choose a source' });
      applyUrlValidators(path.resumeLink);
      applyTextLengthValidators(path.note);
    },
    { submission: { action: async () => this.#save() } },
  );

  constructor() {
    effect(() => {
      const id = this.applicationId() ?? null;

      untracked(() => this.#store.dispatch(ApplicationFormActions.opened({ id })));
    });
  }

  #save(): void {
    const application = toApplicationForm(this.#draft());
    const id = this.applicationId();

    if (!application) {
      return;
    }

    if (id) {
      this.#store.dispatch(ApplicationFormActions.updateClicked({ id, application }));
    } else {
      this.#store.dispatch(ApplicationFormActions.createClicked({ application }));
    }
  }
}
