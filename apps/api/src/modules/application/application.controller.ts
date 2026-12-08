import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApplicationDto, PageDto } from '@vacancy-tracker/core';
import { CurrentUser } from '../auth/auth.decorator';
import { AccessTokenPayload } from '../auth/auth.type';
import { SearchDto } from '../../core/search/search.dto';
import { ApplicationService } from './application.service';

@Controller('application')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() user: AccessTokenPayload,
    @Body() search: SearchDto,
  ): Promise<PageDto<ApplicationDto>> {
    return this.applicationService.search(user.sub, search);
  }
}
