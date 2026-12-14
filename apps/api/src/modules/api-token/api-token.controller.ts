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
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { ApiError, ApiIdParam, ApiProtected } from '../../core/swagger/swagger.decorator';
import { CurrentUser, SessionOnly } from '../auth/auth.decorator';
import { AccessTokenPayload } from '../auth/auth.type';
import { ApiTokenService } from './api-token.service';
import {
  ApiTokenCreateValidatedDto,
  ApiTokenFirstResponseDto,
  ApiTokenResponseDto,
} from './api-token.dto';

@ApiTags(API_TAGS.apiToken)
@ApiProtected()
@ApiError(HttpStatus.FORBIDDEN, 'This action is not available with an API token')
@SessionOnly()
@Controller('api-token')
export class ApiTokenController {
  constructor(private readonly apiTokenService: ApiTokenService) {}

  @ApiOperation({
    summary: 'Create a personal API token',
    description: 'The token is returned only in this response.',
  })
  @ApiCreatedResponse({ type: ApiTokenFirstResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, 'The request body is invalid')
  @Post()
  create(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: ApiTokenCreateValidatedDto,
  ): Promise<ApiTokenFirstDto> {
    return this.apiTokenService.create(user.sub, dto);
  }

  @ApiOperation({ summary: 'Get the API tokens of the user' })
  @ApiOkResponse({ type: [ApiTokenResponseDto] })
  @Get('list')
  getList(@CurrentUser() user: AccessTokenPayload): Promise<ApiTokenDto[]> {
    return this.apiTokenService.getList(user.sub);
  }

  @ApiOperation({ summary: 'Delete an API token' })
  @ApiIdParam('API token id')
  @ApiNoContentResponse({ description: 'The token is deleted and stops working' })
  @ApiError(HttpStatus.NOT_FOUND, 'API token not found')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.apiTokenService.delete(user.sub, id);
  }
}
