import { BadRequestException } from '@nestjs/common';
import {
  DASHBOARD_FILTER_FIELD_CODES,
  DashboardRequestDto,
  FILTER_TYPE_CODES,
  Source,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { DashboardFilter } from './dashboard.type';

export function toDashboardFilter({ filters, timeZone }: DashboardRequestDto): DashboardFilter {
  const result: DashboardFilter = { from: null, to: null, sourceCodes: [], timeZone };
  const usedFields = new Set<string>();

  for (const filter of filters) {
    if (usedFields.has(filter.field)) {
      throw new BadRequestException(`Field ${filter.field} is used more than once`);
    }

    usedFields.add(filter.field);

    if (
      filter.field === DASHBOARD_FILTER_FIELD_CODES.createdAt &&
      filter.type === FILTER_TYPE_CODES.Range
    ) {
      result.from = toTime(filter.from);
      result.to = toTime(filter.to);
    } else if (
      filter.field === DASHBOARD_FILTER_FIELD_CODES.source &&
      filter.type === FILTER_TYPE_CODES.In
    ) {
      result.sourceCodes = toSourceCodes(filter.values);
    } else {
      throw new BadRequestException(
        `Filter ${filter.type} by the field ${filter.field} is not supported`,
      );
    }
  }

  return result;
}

function toTime(value: number | string | undefined): number | null {
  if (value === undefined || value === null) {
    return null;
  }

  const time = new Date(value).getTime();

  if (Number.isNaN(time)) {
    throw new BadRequestException(`${value} is not a date`);
  }

  return time;
}

function toSourceCodes(values: string[] = []): Source[] {
  const codes: string[] = Object.values(SOURCE_CODES);
  const unknownCode = values.find((value) => !codes.includes(value));

  if (unknownCode !== undefined) {
    throw new BadRequestException(`Source ${unknownCode} is unknown`);
  }

  return [...new Set(values)] as Source[];
}
