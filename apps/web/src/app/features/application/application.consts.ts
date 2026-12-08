import { ApplicationStatus, Source } from '@vacancy-tracker/core';

export const PAGE_SIZE_OPTIONS = [10, 20, 50];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  FOUND: 'Found',
  APPLIED: 'Applied',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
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
