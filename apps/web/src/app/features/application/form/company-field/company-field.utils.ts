import { FILTER_TYPE_CODES, Search, START_PAGE } from '@vacancy-tracker/core';

const SEARCH_PAGE_SIZE = 10;

export function toCompanySearch(query: string): Search {
  const name = query.trim();

  return {
    pagination: { page: START_PAGE, pageSize: SEARCH_PAGE_SIZE },
    sorting: { sortBy: 'name', sortOrder: 'asc' },
    filters: name ? [{ field: 'name', type: FILTER_TYPE_CODES.Like, value: name }] : [],
  };
}
