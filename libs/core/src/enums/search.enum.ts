export const FILTER_TYPE_CODES = {
  Like: 'like',
  In: 'in',
  Range: 'range',
} as const;

export type FilterType = (typeof FILTER_TYPE_CODES)[keyof typeof FILTER_TYPE_CODES];
