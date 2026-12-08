import { ApplicationForm } from './application-form.type';
import { ApplicationRequestDto } from '@vacancy-tracker/core';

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
