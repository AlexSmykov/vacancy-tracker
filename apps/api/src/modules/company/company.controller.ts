import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { COMPANY_SEARCH_FIELDS, CompanyDto, PageDto } from '@vacancy-tracker/core';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { ApiSearch } from '../../core/search/search.decorator';
import { SearchValidatedDto } from '../../core/search/search.dto';
import { ApiError, ApiProtected } from '../../core/swagger/swagger.decorator';
import { CompanyService } from './company.service';
import { CompanyResponseDto, CompanyValidatedDto } from './company.dto';

@ApiTags(API_TAGS.company)
@ApiProtected()
@Controller('company')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @ApiSearch({ summary: 'Find companies', fields: COMPANY_SEARCH_FIELDS, item: CompanyResponseDto })
  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Body() search: SearchValidatedDto,
  ): Promise<PageDto<CompanyDto>> {
    return this.companyService.search(user.sub, search);
  }

  @ApiOperation({ summary: 'Add a company' })
  @ApiCreatedResponse({ type: CompanyResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, 'The request body is invalid')
  @ApiError(HttpStatus.CONFLICT, 'Company with this name already exists')
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CompanyValidatedDto,
  ): Promise<CompanyDto> {
    return this.companyService.create(user.sub, dto, user.editor);
  }
}
