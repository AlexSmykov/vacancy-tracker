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
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '../../core/swagger/swagger.const';
import {
  APPLICATION_SEARCH_FIELDS,
  ApplicationDto,
  ApplicationFullDto,
  PageDto,
} from '@vacancy-tracker/core';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { ApiSearch } from '../../core/search/search.decorator';
import { SearchValidatedDto } from '../../core/search/search.dto';
import { ApiError, ApiIdParam, ApiProtected } from '../../core/swagger/swagger.decorator';
import { ApplicationService } from './application.service';
import {
  ApplicationFullResponseDto,
  ApplicationResponseDto,
  ApplicationStatusChangeValidatedDto,
  ApplicationValidatedDto,
} from './application.dto';

const ID_DESCRIPTION = 'Application id';
const INVALID_BODY_TEXT = 'The request body is invalid';
const NOT_FOUND_TEXT = 'Application not found';
const LINK_EXISTS_TEXT = 'Application with this vacancy link already exists';

@ApiTags(API_TAGS.application)
@ApiProtected()
@Controller('application')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @ApiSearch({
    summary: 'Find applications',
    fields: APPLICATION_SEARCH_FIELDS,
    item: ApplicationResponseDto,
  })
  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Body() search: SearchValidatedDto,
  ): Promise<PageDto<ApplicationDto>> {
    return this.applicationService.search(user.sub, search);
  }

  @ApiOperation({
    summary: 'Add an application',
    description: 'The new application starts in the status "found".',
  })
  @ApiCreatedResponse({ type: ApplicationResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @ApiError(HttpStatus.NOT_FOUND, 'Company not found')
  @ApiError(HttpStatus.CONFLICT, LINK_EXISTS_TEXT)
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApplicationValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.create(user.sub, dto, user.editor);
  }

  @ApiOperation({ summary: 'Get an application with its status history' })
  @ApiIdParam(ID_DESCRIPTION)
  @ApiOkResponse({ type: ApplicationFullResponseDto })
  @ApiError(HttpStatus.NOT_FOUND, NOT_FOUND_TEXT)
  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApplicationFullDto> {
    return this.applicationService.get(user.sub, id);
  }

  @ApiOperation({
    summary: 'Change the data of an application',
    description: 'The status is changed by a separate request.',
  })
  @ApiIdParam(ID_DESCRIPTION)
  @ApiOkResponse({ type: ApplicationResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, INVALID_BODY_TEXT)
  @ApiError(HttpStatus.NOT_FOUND, 'Application or company not found')
  @ApiError(HttpStatus.CONFLICT, LINK_EXISTS_TEXT)
  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplicationValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.update(user.sub, id, dto, user.editor);
  }

  @ApiOperation({
    summary: 'Move an application to another status',
    description: 'Adds a record to the status history of the application.',
  })
  @ApiIdParam(ID_DESCRIPTION)
  @ApiOkResponse({ type: ApplicationResponseDto })
  @ApiError(
    HttpStatus.BAD_REQUEST,
    'The body is invalid, the status is the same, or the reject reason does not fit the status',
  )
  @ApiError(HttpStatus.NOT_FOUND, NOT_FOUND_TEXT)
  @ApiError(HttpStatus.CONFLICT, 'The status was changed by another request at the same time')
  @Put(':id/status-change')
  changeStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplicationStatusChangeValidatedDto,
  ): Promise<ApplicationDto> {
    return this.applicationService.changeStatus(user.sub, id, dto, user.editor);
  }

  @ApiOperation({ summary: 'Delete an application' })
  @ApiIdParam(ID_DESCRIPTION)
  @ApiNoContentResponse({ description: 'The application is deleted' })
  @ApiError(HttpStatus.NOT_FOUND, NOT_FOUND_TEXT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.applicationService.delete(user.sub, id);
  }
}
