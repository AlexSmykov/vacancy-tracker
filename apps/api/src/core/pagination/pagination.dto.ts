import { PageRequestDto } from '@vacancy-tracker/shared-types';
import { Max, Min } from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, START_PAGE } from '@vacancy-tracker/shared-consts';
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
