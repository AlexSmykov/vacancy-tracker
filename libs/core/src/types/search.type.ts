import { FILTER_TYPE_CODES } from '../enums';

export type SortOrder = 'asc' | 'desc';

export type Pagination = {
  page: number;
  pageSize: number;
};

export type Sorting = {
  sortBy: string;
  sortOrder: SortOrder;
};

export type LikeFilter = {
  field: string;
  type: typeof FILTER_TYPE_CODES.Like;
  value: string;
};

export type InFilter = {
  field: string;
  type: typeof FILTER_TYPE_CODES.In;
  values: string[];
};

export type RangeFilter = {
  field: string;
  type: typeof FILTER_TYPE_CODES.Range;
  from?: number | string;
  to?: number | string;
};

export type SearchFilter = LikeFilter | InFilter | RangeFilter;

export type Search = {
  pagination: Pagination;
  sorting: Sorting;
  filters: SearchFilter[];
};

export type PageDto<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
