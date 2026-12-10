import { ObjectValues } from '../types';

export const REJECT_REASON_CODES = {
  noResponse: 'noResponse',
  rejectedByCompany: 'rejectedByCompany',
  rejectedByMe: 'rejectedByMe',
  other: 'other',
} as const;

export const REJECT_REASON_NAMES: Record<ObjectValues<typeof REJECT_REASON_CODES>, string> = {
  [REJECT_REASON_CODES.noResponse]: 'Нет ответа',
  [REJECT_REASON_CODES.rejectedByCompany]: 'Отказ компании',
  [REJECT_REASON_CODES.rejectedByMe]: 'Отказался сам',
  [REJECT_REASON_CODES.other]: 'Другое',
};
