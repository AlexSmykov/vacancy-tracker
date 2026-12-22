import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import {
  CompanyDto,
  DEFAULT_PAGE_SIZE,
  FILTER_TYPE_CODES,
  PageDto,
  START_PAGE,
} from '@vacancy-tracker/core';
import * as z from 'zod';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { CompanyValidatedDto } from '../company/company.dto';
import { CompanyService } from '../company/company.service';

const searchSchema = z.object({
  name: z.string().optional().describe('Part of the company name, case-insensitive'),
});

const createSchema = z.object({
  name: z.string().describe('Company name'),
  logoUrl: z.string().nullable().default(null).describe('Link to the company logo'),
});

type SearchCompaniesInput = z.infer<typeof searchSchema>;

@Injectable()
export class CompanyTools {
  constructor(private readonly companyService: CompanyService) {}

  @Tool({
    name: 'searchCompanies',
    description: 'Find companies of the current user by name',
    inputSchema: searchSchema,
    annotations: { readOnlyHint: true },
  })
  search(
    input: SearchCompaniesInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PageDto<CompanyDto>> {
    return this.companyService.search(user.sub, {
      pagination: { page: START_PAGE, pageSize: DEFAULT_PAGE_SIZE },
      sorting: { sortBy: 'name', sortOrder: 'asc' },
      filters: input.name
        ? [{ field: 'name', type: FILTER_TYPE_CODES.Like, value: input.name }]
        : [],
    });
  }

  @Tool({
    name: 'createCompany',
    description: 'Add a company for the current user',
    inputSchema: createSchema,
  })
  create(input: CompanyValidatedDto, @CurrentUser() user: AuthenticatedUser): Promise<CompanyDto> {
    return this.companyService.create(user.sub, input, user.editor);
  }
}
