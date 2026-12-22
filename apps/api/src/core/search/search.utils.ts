import { BadRequestException } from '@nestjs/common';
import {
  FILTER_TYPE_CODES,
  PageDto,
  Search,
  SearchFilter,
  START_PAGE,
} from '@vacancy-tracker/core';
import { Prisma } from '../../generated/prisma/client';

type SearchArgs<TModel> = Pick<Prisma.Args<TModel, 'findMany'>, 'where' | 'include'>;
type SearchRows<TModel, TArgs> = Prisma.Result<TModel, TArgs, 'findMany'>;

type SearchTable = {
  findMany(args: unknown): Promise<unknown[]>;
  count(args: unknown): Promise<number>;
};

export async function searchPage<TModel, TArgs extends SearchArgs<TModel>>(
  model: TModel,
  search: Search,
  fields: string[],
  args: TArgs,
): Promise<PageDto<SearchRows<TModel, TArgs>[number]>> {
  const { page, pageSize } = search.pagination;
  const { sortBy, sortOrder } = search.sorting;
  const usedFields = [sortBy, ...search.filters.map((filter) => filter.field)];

  for (const field of usedFields) {
    if (!fields.includes(field)) {
      throw new BadRequestException(`Field ${field} is not supported`);
    }
  }

  const table = model as unknown as SearchTable;
  const where = { AND: [args.where ?? {}, ...search.filters.map(checkFilter)] };

  try {
    const [items, total] = await Promise.all([
      table.findMany({
        ...args,
        where,
        orderBy: [toNested(sortBy, sortOrder), { id: sortOrder }],
        skip: (page - START_PAGE) * pageSize,
        take: pageSize,
      }),
      table.count({ where }),
    ]);

    return { items: items as SearchRows<TModel, TArgs>, total, page, pageSize };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientValidationError) {
      throw new BadRequestException('Filter or sorting does not fit the field');
    }

    throw error;
  }
}

function checkFilter(filter: SearchFilter): unknown {
  switch (filter.type) {
    case FILTER_TYPE_CODES.Like:
      return toNested(filter.field, { contains: filter.value, mode: 'insensitive' });

    case FILTER_TYPE_CODES.In:
      return toNested(filter.field, { in: filter.values });

    case FILTER_TYPE_CODES.Range:
      return toNested(filter.field, { gte: filter.from, lte: filter.to });
  }
}

function toNested(path: string, value: unknown): unknown {
  return path.split('.').reduceRight((nested, key) => ({ [key]: nested }), value);
}
