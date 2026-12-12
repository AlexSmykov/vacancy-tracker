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
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { CurrentUser, SessionOnly } from '../auth/auth.decorator';
import { AccessTokenPayload } from '../auth/auth.type';
import { ApiTokenService } from './api-token.service';
import { ApiTokenCreateValidatedDto } from './api-token.dto';

@SessionOnly()
@Controller('api-token')
export class ApiTokenController {
  constructor(private readonly apiTokenService: ApiTokenService) {}

  @Post()
  create(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: ApiTokenCreateValidatedDto,
  ): Promise<ApiTokenFirstDto> {
    return this.apiTokenService.create(user.sub, dto);
  }

  @Get('list')
  getList(@CurrentUser() user: AccessTokenPayload): Promise<ApiTokenDto[]> {
    return this.apiTokenService.getList(user.sub);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.apiTokenService.delete(user.sub, id);
  }
}
