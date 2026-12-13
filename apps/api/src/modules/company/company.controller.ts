import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CompanyDto, PageDto } from '@vacancy-tracker/core';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { SearchDto } from '../../core/search/search.dto';
import { CompanyService } from './company.service';
import { CompanyValidatedDto } from './company.dto';

@Controller('company')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Body() search: SearchDto,
  ): Promise<PageDto<CompanyDto>> {
    return this.companyService.search(user.sub, search);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CompanyValidatedDto,
  ): Promise<CompanyDto> {
    return this.companyService.create(user.sub, dto, user.editor);
  }
}
