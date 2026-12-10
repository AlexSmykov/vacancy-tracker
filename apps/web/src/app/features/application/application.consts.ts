import { ApplicationStatus, Source, SOURCE_CODES } from '@vacancy-tracker/core';
import { FormSelectOption } from '../../shared/components/forms/controls/select-field/form-select-field.type';

export const PAGE_SIZE_OPTIONS = [10, 20, 50];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  found: 'Found',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

export const SOURCE_LABELS: Record<Source, string> = {
  telegram: 'Telegram',
  companySite: 'Company site',
  headHunter: 'HeadHunter',
  linkedin: 'LinkedIn',
  hireHi: 'HireHi',
  jobTogether: 'JobTogether',
  referral: 'Referral',
  other: 'Other',
};

export const SOURCE_OPTIONS: FormSelectOption<Source>[] = Object.values(SOURCE_CODES).map(
  (value) => ({
    value,
    label: SOURCE_LABELS[value],
  }),
);
