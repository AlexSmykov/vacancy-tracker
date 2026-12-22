import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import {
  APPLICATION_SEARCH_FIELDS,
  APPLICATION_STATUS_CODES,
  ApplicationDto,
  ApplicationFullDto,
  DEFAULT_PAGE_SIZE,
  FILTER_TYPE_CODES,
  PageDto,
  REJECT_REASON_CODES,
  Search,
  SearchFilter,
  SORT_ORDERS,
  SOURCE_CODES,
  START_PAGE,
} from '@vacancy-tracker/core';
import * as z from 'zod';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { ApplicationValidatedDto } from '../application/application.dto';
import { ApplicationService } from '../application/application.service';
import { ApplicationStatusChangeToolDto, ApplicationUpdateToolDto } from './mcp-server.dto';

type WithApplicationId = { applicationId: string };

const HTTP_PROTOCOL = /^https?$/;

const createSchema = z.object({
  position: z.string().describe('Vacancy position'),
  vacancyLink: z.url({ protocol: HTTP_PROTOCOL }).describe('Link to vacancy'),
  resumeLink: z
    .url({ protocol: HTTP_PROTOCOL })
    .nullable()
    .default(null)
    .describe('Link to sent resume'),
  note: z.string().nullable().default(null).describe('Additional notes for vacancy'),
  companyId: z.uuid().describe('Saved company id'),
  sourceCode: z.enum(SOURCE_CODES).describe('Internal code for "source"'),
});

const applicationIdSchema = z.object({
  applicationId: z.uuid().describe('Application id'),
});

const updateSchema = z.object({
  applicationId: z.uuid().describe('Application id'),
  position: z.string().describe('Vacancy position'),
  vacancyLink: z.url({ protocol: HTTP_PROTOCOL }).describe('Link to vacancy'),
  resumeLink: z
    .url({ protocol: HTTP_PROTOCOL })
    .nullable()
    .default(null)
    .describe('Link to sent resume'),
  note: z.string().nullable().default(null).describe('Additional notes for vacancy'),
  companyId: z.uuid().describe('Saved company id'),
  sourceCode: z.enum(SOURCE_CODES).describe('Internal code for "source"'),
});

const statusChangeSchema = z.object({
  applicationId: z.uuid().describe('Application id'),
  status: z.enum(APPLICATION_STATUS_CODES).describe('New status, must differ from the current one'),
  rejectReasonCode: z
    .enum(REJECT_REASON_CODES)
    .nullable()
    .default(null)
    .describe('Required when the new status is "rejected", must be empty for any other status'),
  comment: z.string().nullable().default(null).describe('Comment for the status history record'),
});

const SEARCH_MAX_PAGE_SIZE = 100;

const searchSchema = z.object({
  position: z.string().optional().describe('Part of the job title, case-insensitive'),
  companyName: z.string().optional().describe('Part of the company name, case-insensitive'),
  statuses: z
    .array(z.enum(APPLICATION_STATUS_CODES))
    .optional()
    .describe('Keep only applications in these statuses'),
  createdFrom: z.iso
    .datetime({ offset: true })
    .optional()
    .describe('Created at or after this moment, ISO 8601 with time zone'),
  createdTo: z.iso
    .datetime({ offset: true })
    .optional()
    .describe('Created at or before this moment, ISO 8601 with time zone'),
  updatedFrom: z.iso
    .datetime({ offset: true })
    .optional()
    .describe('Last changed at or after this moment, ISO 8601 with time zone'),
  updatedTo: z.iso
    .datetime({ offset: true })
    .optional()
    .describe('Last changed at or before this moment, ISO 8601 with time zone'),
  sortBy: z.enum(APPLICATION_SEARCH_FIELDS).default('updatedAt').describe('Field to sort by'),
  sortOrder: z.enum(SORT_ORDERS).default('desc').describe('Sort direction'),
  page: z.int().min(START_PAGE).default(START_PAGE).describe('Page number'),
  pageSize: z
    .int()
    .min(1)
    .max(SEARCH_MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE)
    .describe('Applications per page'),
});

type SearchApplicationsInput = z.infer<typeof searchSchema>;

function toSearch(input: SearchApplicationsInput): Search {
  const filters: SearchFilter[] = [];

  if (input.position) {
    filters.push({ field: 'position', type: FILTER_TYPE_CODES.Like, value: input.position });
  }

  if (input.companyName) {
    filters.push({ field: 'company.name', type: FILTER_TYPE_CODES.Like, value: input.companyName });
  }

  if (input.statuses?.length) {
    filters.push({ field: 'status', type: FILTER_TYPE_CODES.In, values: input.statuses });
  }

  if (input.createdFrom || input.createdTo) {
    filters.push({
      field: 'createdAt',
      type: FILTER_TYPE_CODES.Range,
      from: input.createdFrom,
      to: input.createdTo,
    });
  }

  if (input.updatedFrom || input.updatedTo) {
    filters.push({
      field: 'updatedAt',
      type: FILTER_TYPE_CODES.Range,
      from: input.updatedFrom,
      to: input.updatedTo,
    });
  }

  return {
    pagination: { page: input.page, pageSize: input.pageSize },
    sorting: { sortBy: input.sortBy, sortOrder: input.sortOrder },
    filters,
  };
}

@Injectable()
export class ApplicationTools {
  constructor(private readonly applicationService: ApplicationService) {}

  @Tool({
    name: 'searchApplications',
    description:
      'Find applications of the current user by job title, company, status and dates. Returns one page and the total count',
    inputSchema: searchSchema,
    annotations: { readOnlyHint: true },
  })
  search(
    input: SearchApplicationsInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PageDto<ApplicationDto>> {
    return this.applicationService.search(user.sub, toSearch(input));
  }

  @Tool({
    name: 'createApplication',
    description: 'Add new application to current user',
    inputSchema: createSchema,
  })
  create(
    input: ApplicationValidatedDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationDto> {
    return this.applicationService.create(user.sub, input, user.editor);
  }

  @Tool({
    name: 'getApplication',
    description: 'Get full application with status history by id',
    inputSchema: applicationIdSchema,
    annotations: { readOnlyHint: true },
  })
  get(
    input: WithApplicationId,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationFullDto> {
    return this.applicationService.get(user.sub, input.applicationId);
  }

  @Tool({
    name: 'updateApplication',
    description: 'Update data of existing application',
    inputSchema: updateSchema,
  })
  update(
    input: ApplicationUpdateToolDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationDto> {
    return this.applicationService.update(user.sub, input.applicationId, input, user.editor);
  }

  @Tool({
    name: 'changeApplicationStatus',
    description: 'Move an application to another status and add a record to its status history',
    inputSchema: statusChangeSchema,
  })
  changeStatus(
    input: ApplicationStatusChangeToolDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationDto> {
    return this.applicationService.changeStatus(user.sub, input.applicationId, input, user.editor);
  }

  @Tool({
    name: 'deleteApplication',
    description: 'Delete existing application',
    inputSchema: applicationIdSchema,
    annotations: { destructiveHint: true },
  })
  delete(input: WithApplicationId, @CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.applicationService.delete(user.sub, input.applicationId);
  }
}
