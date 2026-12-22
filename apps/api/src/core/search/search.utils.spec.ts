import { BadRequestException } from '@nestjs/common';
import { FILTER_TYPE_CODES, Search, SearchFilter } from '@vacancy-tracker/core';
import { Prisma } from '../../generated/prisma/client';
import { searchPage } from './search.utils';

const ROWS = [
  { id: '1', name: 'first' },
  { id: '2', name: 'second' },
];
const TOTAL = 45;
const WHERE = { userId: 'user-id' };
const FIELDS = ['name', 'owner.name', 'createdAt'];

const createSearch = (overrides: Partial<Search> = {}): Search => ({
  pagination: { page: 1, pageSize: 20 },
  sorting: { sortBy: 'name', sortOrder: 'asc' },
  filters: [],
  ...overrides,
});

describe('searchPage', () => {
  const model = { findMany: jest.fn(), count: jest.fn() };
  const table = model as unknown as Prisma.ApplicationDelegate;

  const run = (search: Search) => searchPage(table, search, FIELDS, { where: WHERE });
  const runWithFilters = (...filters: SearchFilter[]) => run(createSearch({ filters }));
  const getWhere = () => model.findMany.mock.calls[0][0].where;
  const getOrderBy = () => model.findMany.mock.calls[0][0].orderBy;

  beforeEach(() => {
    jest.resetAllMocks();
    model.findMany.mockResolvedValue(ROWS);
    model.count.mockResolvedValue(TOTAL);
  });

  it('returns rows with the total and the requested page', async () => {
    const result = await run(createSearch({ pagination: { page: 2, pageSize: 10 } }));

    expect(result).toEqual({ items: ROWS, total: TOTAL, page: 2, pageSize: 10 });
  });

  it('skips the rows of previous pages', async () => {
    await run(createSearch({ pagination: { page: 3, pageSize: 10 } }));

    expect(model.findMany.mock.calls[0][0]).toMatchObject({ skip: 20, take: 10 });
  });

  it('sorts by the requested field and then by id', async () => {
    await run(createSearch({ sorting: { sortBy: 'name', sortOrder: 'desc' } }));

    expect(getOrderBy()).toEqual([{ name: 'desc' }, { id: 'desc' }]);
  });

  it('sorts by a field of a related table', async () => {
    await run(createSearch({ sorting: { sortBy: 'owner.name', sortOrder: 'asc' } }));

    expect(getOrderBy()).toEqual([{ owner: { name: 'asc' } }, { id: 'asc' }]);
  });

  it('keeps the base where when there are no filters', async () => {
    await run(createSearch());

    expect(getWhere()).toEqual({ AND: [WHERE] });
  });

  it('adds every filter to the base where', async () => {
    await runWithFilters(
      { field: 'name', type: FILTER_TYPE_CODES.Like, value: 'first' },
      { field: 'owner.name', type: FILTER_TYPE_CODES.In, values: ['Alex'] },
      { field: 'createdAt', type: FILTER_TYPE_CODES.Range, from: '2026-11-01T00:00:00.000Z' },
    );

    expect(getWhere()).toEqual({
      AND: [
        WHERE,
        { name: { contains: 'first', mode: 'insensitive' } },
        { owner: { name: { in: ['Alex'] } } },
        { createdAt: { gte: '2026-11-01T00:00:00.000Z', lte: undefined } },
      ],
    });
  });

  it('counts with the same where as the list', async () => {
    await runWithFilters({ field: 'name', type: FILTER_TYPE_CODES.Like, value: 'first' });

    expect(model.count.mock.calls[0][0].where).toEqual(getWhere());
  });

  it('rejects sorting by a field outside the list', async () => {
    const search = createSearch({ sorting: { sortBy: 'passwordHash', sortOrder: 'asc' } });

    await expect(run(search)).rejects.toBeInstanceOf(BadRequestException);
    expect(model.findMany).not.toHaveBeenCalled();
  });

  it('rejects a filter by a field outside the list', async () => {
    const filter: SearchFilter = { field: 'user.email', type: FILTER_TYPE_CODES.Like, value: 'a' };

    await expect(runWithFilters(filter)).rejects.toBeInstanceOf(BadRequestException);
    expect(model.findMany).not.toHaveBeenCalled();
  });

  it('answers with a bad request when the filter does not fit the field', async () => {
    const error = new Prisma.PrismaClientValidationError('message', { clientVersion: 'test' });
    model.findMany.mockRejectedValue(error);

    await expect(run(createSearch())).rejects.toBeInstanceOf(BadRequestException);
  });

  it('passes other errors on', async () => {
    const error = new Error('connection lost');
    model.findMany.mockRejectedValue(error);

    await expect(run(createSearch())).rejects.toBe(error);
  });
});
