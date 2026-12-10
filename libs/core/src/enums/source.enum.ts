import { ObjectValues } from '../types';

export const SOURCE_CODES = {
  telegram: 'telegram',
  companySite: 'companySite',
  headHunter: 'headHunter',
  linkedin: 'linkedin',
  hireHi: 'hireHi',
  jobTogether: 'jobTogether',
  referral: 'referral',
  other: 'other',
} as const;

export const SOURCE_NAMES: Record<ObjectValues<typeof SOURCE_CODES>, string> = {
  [SOURCE_CODES.telegram]: 'Telegram',
  [SOURCE_CODES.companySite]: 'Сайт компании',
  [SOURCE_CODES.headHunter]: 'hh.ru',
  [SOURCE_CODES.linkedin]: 'LinkedIn',
  [SOURCE_CODES.hireHi]: 'HireHi',
  [SOURCE_CODES.jobTogether]: 'JobTogether',
  [SOURCE_CODES.referral]: 'Рекомендация',
  [SOURCE_CODES.other]: 'Другое',
};
