import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApplicationDto, ApplicationFullDto, PageDto } from '@vacancy-tracker/core';
import { CurrentUser } from '../auth/auth.decorator';
import { AccessTokenPayload } from '../auth/auth.type';
import { SearchDto } from '../../core/search/search.dto';
import { ApplicationService } from './application.service';
import { ApplicationStatusChangeValidatedDto, ApplicationValidatedDto } from './application.dto';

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

  @Post()
  create(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: ApplicationValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.create(user.sub, dto);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApplicationFullDto> {
    return this.applicationService.get(user.sub, id);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplicationValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.update(user.sub, id, dto);
  }

  @Put(':id/status-change')
  changeStatus(
    @CurrentUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplicationStatusChangeValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.changeStatus(user.sub, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.applicationService.delete(user.sub, id);
  }
}
