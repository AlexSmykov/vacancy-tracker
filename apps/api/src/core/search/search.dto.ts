import {
  DEFAULT_PAGE_SIZE,
  FILTER_TYPE_CODES,
  FilterType,
  MAX_PAGE_SIZE,
  PageDto,
  Pagination,
  Search,
  SearchFilter,
  SORT_ORDERS,
  Sorting,
  SortOrder,
  START_PAGE,
} from '@vacancy-tracker/core';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

const RANGE_BOUND_SCHEMA = [{ type: 'number' }, { type: 'string' }];

export class PaginationValidatedDto implements Pagination {
  @ApiPropertyOptional({ type: 'integer', minimum: START_PAGE, default: START_PAGE })
  @IsInt()
  @Min(START_PAGE)
  page = START_PAGE;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: MAX_PAGE_SIZE,
    default: DEFAULT_PAGE_SIZE,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize = DEFAULT_PAGE_SIZE;
}

export class SortingValidatedDto implements Sorting {
  @ApiProperty()
  @IsString()
  sortBy!: string;

  @ApiProperty({ enum: SORT_ORDERS })
  @IsIn(SORT_ORDERS)
  sortOrder!: SortOrder;
}

export class FilterValidatedDto {
  @ApiProperty()
  @IsString()
  field!: string;

  @ApiProperty({ enum: Object.values(FILTER_TYPE_CODES) })
  @IsEnum(FILTER_TYPE_CODES)
  type!: FilterType;

  @ApiPropertyOptional({ description: 'For "like": a part of the text, case-insensitive' })
  @IsOptional()
  @IsString()
  value?: string;

  @ApiPropertyOptional({ type: [String], description: 'For "in": the allowed values' })
  @IsOptional()
  @IsString({ each: true })
  values?: string[];

  @ApiPropertyOptional({
    oneOf: RANGE_BOUND_SCHEMA,
    description: 'For "range": the lower bound, dates in ISO 8601',
  })
  @IsOptional()
  from?: number | string;

  @ApiPropertyOptional({ oneOf: RANGE_BOUND_SCHEMA, description: 'For "range": the upper bound' })
  @IsOptional()
  to?: number | string;
}

export class SearchValidatedDto implements Search {
  @ApiPropertyOptional()
  @Nested(() => PaginationValidatedDto)
  pagination = new PaginationValidatedDto();

  @Nested(() => SortingValidatedDto)
  sorting!: SortingValidatedDto;

  @ApiPropertyOptional({ type: [FilterValidatedDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FilterValidatedDto)
  filters: SearchFilter[] = [];
}

export class PageResponseDto implements Omit<PageDto<unknown>, 'items'> {
  @ApiProperty({ description: 'How many items match the search in total', example: 1 })
  total!: number;

  @ApiProperty({ example: START_PAGE })
  page!: number;

  @ApiProperty({ example: DEFAULT_PAGE_SIZE })
  pageSize!: number;
}
