import { ApplicationRequestDto } from '@vacancy-tracker/core';
import { ApplicationForm, ApplicationFormDraft } from './application-form.type';

export function toApplicationRequestDto(formValue: ApplicationForm): ApplicationRequestDto {
  return {
    position: formValue.position,
    vacancyLink: formValue.vacancyLink,
    resumeLink: formValue.resumeLink,
    note: formValue.note,
    companyId: formValue.company.id,
    sourceCode: formValue.sourceCode,
  };
}

export function toApplicationFormDraft(application: ApplicationForm | null): ApplicationFormDraft {
  return {
    position: application?.position ?? '',
    company: application?.company ?? null,
    vacancyLink: application?.vacancyLink ?? '',
    sourceCode: application?.sourceCode ?? null,
    resumeLink: application?.resumeLink ?? '',
    note: application?.note ?? '',
  };
}

export function toApplicationForm(draft: ApplicationFormDraft): ApplicationForm | null {
  if (!draft.company || !draft.sourceCode) {
    return null;
  }

  return {
    position: draft.position.trim(),
    company: draft.company,
    vacancyLink: draft.vacancyLink.trim(),
    sourceCode: draft.sourceCode,
    resumeLink: draft.resumeLink.trim() || null,
    note: draft.note.trim() || null,
  };
}
