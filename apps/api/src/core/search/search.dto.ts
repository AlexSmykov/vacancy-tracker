import {
  DEFAULT_PAGE_SIZE,
  FILTER_TYPE,
  FilterType,
  MAX_PAGE_SIZE,
  Pagination,
  Search,
  SearchFilter,
  SORT_ORDERS,
  Sorting,
  SortOrder,
  START_PAGE,
} from '@vacancy-tracker/core';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Nested } from '../validation/validation.decorator';

export class PaginationDto implements Pagination {
  @IsInt()
  @Min(START_PAGE)
  page = START_PAGE;

  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize = DEFAULT_PAGE_SIZE;
}

export class SortingDto implements Sorting {
  @IsString()
  sortBy!: string;

  @IsIn(SORT_ORDERS)
  sortOrder!: SortOrder;
}

export class FilterDto {
  @IsString()
  field!: string;

  @IsEnum(FILTER_TYPE)
  type!: FilterType;

  @IsOptional()
  @IsString()
  value?: string;

  @IsOptional()
  @IsString({ each: true })
  values?: string[];

  @IsOptional()
  from?: number | string;

  @IsOptional()
  to?: number | string;
}

export class SearchDto implements Search {
  @Nested(() => PaginationDto)
  pagination = new PaginationDto();

  @Nested(() => SortingDto)
  sorting!: SortingDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FilterDto)
  filters: SearchFilter[] = [];
}
