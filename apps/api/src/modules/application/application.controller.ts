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
import { AuthenticatedUser } from '../auth/auth.type';
import { SearchDto } from '../../core/search/search.dto';
import { ApplicationService } from './application.service';
import { ApplicationStatusChangeValidatedDto, ApplicationValidatedDto } from './application.dto';

@Controller('application')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Body() search: SearchDto,
  ): Promise<PageDto<ApplicationDto>> {
    return this.applicationService.search(user.sub, search);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApplicationValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.create(user.sub, dto, user.editor);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApplicationFullDto> {
    return this.applicationService.get(user.sub, id);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplicationValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.update(user.sub, id, dto, user.editor);
  }

  @Put(':id/status-change')
  changeStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplicationStatusChangeValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.changeStatus(user.sub, id, dto, user.editor);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.applicationService.delete(user.sub, id);
  }
}
