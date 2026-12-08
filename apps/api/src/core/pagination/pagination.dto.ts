import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  PageRequestDto,
  START_PAGE,
} from '@vacancy-tracker/core';
import { Max, Min } from 'class-validator';
import { Integer } from '../validation/validation.decorator';

export class PageQueryDto implements Required<PageRequestDto> {
  @Integer()
  @Min(START_PAGE)
  page = START_PAGE;

  @Integer()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize = DEFAULT_PAGE_SIZE;
}
