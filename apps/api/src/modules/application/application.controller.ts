import { Controller, Get, Query } from '@nestjs/common';
import { ApplicationDto, PageDto } from '@vacancy-tracker/shared-types';
import { ApplicationService } from './application.service';
import { PageQueryDto } from '../../core/pagination/pagination.dto';
import { CurrentUser } from '../auth/auth.decorator';
import { AccessTokenPayload } from '../auth/auth.type';

@Controller('application')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Get('get-list')
  async getList(
    @CurrentUser() user: AccessTokenPayload,
    @Query() query: PageQueryDto,
  ): Promise<PageDto<ApplicationDto>> {
    return this.applicationService.getList(user.sub, query);
  }
}
