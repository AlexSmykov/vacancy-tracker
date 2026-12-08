export const FILTER_TYPE = {
  Like: 'like',
  In: 'in',
  Range: 'range',
} as const;

export type FilterType = (typeof FILTER_TYPE)[keyof typeof FILTER_TYPE];
