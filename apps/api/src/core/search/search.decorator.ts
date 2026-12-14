import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  getSchemaPath,
} from '@nestjs/swagger';
import { DEFAULT_PAGE_SIZE, Search, START_PAGE } from '@vacancy-tracker/core';
import { ApiError } from '../swagger/swagger.decorator';
import { PageResponseDto, SearchValidatedDto } from './search.dto';

type ApiSearchOptions = {
  summary: string;
  fields: string[];
  item: Type<unknown>;
};

function toExample(fields: string[]): Search {
  return {
    pagination: { page: START_PAGE, pageSize: DEFAULT_PAGE_SIZE },
    sorting: { sortBy: fields[0], sortOrder: 'asc' },
    filters: [],
  };
}

export const ApiPageResponse = (item: Type<unknown>) =>
  applyDecorators(
    ApiExtraModels(PageResponseDto, item),
    ApiOkResponse({
      schema: {
        allOf: [
          { $ref: getSchemaPath(PageResponseDto) },
          {
            type: 'object',
            required: ['items'],
            properties: { items: { type: 'array', items: { $ref: getSchemaPath(item) } } },
          },
        ],
      },
    }),
  );

export const ApiSearch = ({ summary, fields, item }: ApiSearchOptions) =>
  applyDecorators(
    ApiOperation({
      summary,
      description: `Sorting and filters accept the fields: ${fields.join(', ')}.`,
    }),
    ApiBody({ type: SearchValidatedDto, examples: { default: { value: toExample(fields) } } }),
    ApiPageResponse(item),
    ApiError(HttpStatus.BAD_REQUEST, 'The search is invalid or uses an unknown field'),
  );
