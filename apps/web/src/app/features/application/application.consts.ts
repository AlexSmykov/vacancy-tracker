import {
  APPLICATION_STATUS_CODES,
  ApplicationRejectCode,
  ApplicationStatus,
  REJECT_REASON_CODES,
  Source,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { FormSelectOption } from '../../shared/components/forms/controls/select-field/form-select-field.type';

export const PAGE_SIZE_OPTIONS = [10, 20, 50];

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  APPLICATION_STATUS_CODES.found,
  APPLICATION_STATUS_CODES.applied,
  APPLICATION_STATUS_CODES.interview,
  APPLICATION_STATUS_CODES.offer,
  APPLICATION_STATUS_CODES.rejected,
];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  found: 'Found',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

export const APPLICATION_STATUS_OPTIONS: FormSelectOption<ApplicationStatus>[] =
  APPLICATION_STATUS_ORDER.map((value) => ({
    value,
    label: APPLICATION_STATUS_LABELS[value],
  }));

export const REJECT_REASON_LABELS: Record<ApplicationRejectCode, string> = {
  noResponse: 'No response',
  rejectedByCompany: 'Rejected by the company',
  rejectedByMe: 'Declined by me',
  other: 'Other',
};

export const REJECT_REASON_OPTIONS: FormSelectOption<ApplicationRejectCode>[] = Object.values(
  REJECT_REASON_CODES,
).map((value) => ({
  value,
  label: REJECT_REASON_LABELS[value],
}));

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
