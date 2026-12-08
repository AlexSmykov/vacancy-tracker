import { FILTER_TYPE } from '../enums/search.enum';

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
  type: typeof FILTER_TYPE.Like;
  value: string;
};

export type InFilter = {
  field: string;
  type: typeof FILTER_TYPE.In;
  values: string[];
};

export type RangeFilter = {
  field: string;
  type: typeof FILTER_TYPE.Range;
  from?: number | string;
  to?: number | string;
};

export type Filter = LikeFilter | InFilter | RangeFilter;

export type Search = {
  pagination: Pagination;
  sorting: Sorting;
  filters: Filter[];
};

export type PageDto<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
