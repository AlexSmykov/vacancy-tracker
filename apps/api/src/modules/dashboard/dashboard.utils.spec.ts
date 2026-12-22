import { BadRequestException } from '@nestjs/common';
import { FILTER_TYPE_CODES, SearchFilter } from '@vacancy-tracker/core';
import { toDashboardFilter } from './dashboard.utils';

const FROM = '2026-12-01T00:00:00.000Z';
const TO = '2026-12-15T23:59:59.999Z';
const TIME_ZONE = 'Europe/Berlin';

const parse = (filters: SearchFilter[]) => toDashboardFilter({ filters, timeZone: TIME_ZONE });

describe('toDashboardFilter', () => {
  it('limits nothing without filters', () => {
    expect(parse([])).toEqual({
      from: null,
      to: null,
      sourceCodes: [],
      timeZone: TIME_ZONE,
    });
  });

  it('reads the period and the sources', () => {
    expect(
      parse([
        { field: 'createdAt', type: FILTER_TYPE_CODES.Range, from: FROM, to: TO },
        { field: 'source.code', type: FILTER_TYPE_CODES.In, values: ['linkedin', 'telegram'] },
      ]),
    ).toEqual({
      from: Date.parse(FROM),
      to: Date.parse(TO),
      sourceCodes: ['linkedin', 'telegram'],
      timeZone: TIME_ZONE,
    });
  });

  it('reads a period open on one side and dates in milliseconds', () => {
    expect(
      parse([{ field: 'createdAt', type: FILTER_TYPE_CODES.Range, from: Date.parse(FROM) }]),
    ).toMatchObject({ from: Date.parse(FROM), to: null });
  });

  it.each<[string, SearchFilter[]]>([
    ['an unknown field', [{ field: 'userId', type: FILTER_TYPE_CODES.In, values: ['user-id'] }]],
    [
      'a filter that does not fit the field',
      [{ field: 'createdAt', type: FILTER_TYPE_CODES.Like, value: '2026' }],
    ],
    ['a wrong date', [{ field: 'createdAt', type: FILTER_TYPE_CODES.Range, from: 'yesterday' }]],
    [
      'an unknown source',
      [{ field: 'source.code', type: FILTER_TYPE_CODES.In, values: ['linkedin', 'unknown'] }],
    ],
    [
      'a repeated field',
      [
        { field: 'createdAt', type: FILTER_TYPE_CODES.Range, from: FROM },
        { field: 'createdAt', type: FILTER_TYPE_CODES.Range, to: TO },
      ],
    ],
  ])('rejects %s', (_, filters) => {
    expect(() => parse(filters)).toThrow(BadRequestException);
  });
});
