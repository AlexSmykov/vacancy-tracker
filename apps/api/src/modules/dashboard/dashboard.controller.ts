import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  DASHBOARD_FILTER_FIELD_CODES,
  DashboardDto,
  DashboardRequestDto,
  FILTER_TYPE_CODES,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { ApiError, ApiProtected } from '../../core/swagger/swagger.decorator';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { DashboardResponseDto, DashboardValidatedDto } from './dashboard.dto';
import { DashboardService } from './dashboard.service';

const REQUEST_EXAMPLE: DashboardRequestDto = {
  timeZone: 'Europe/Berlin',
  filters: [
    {
      field: DASHBOARD_FILTER_FIELD_CODES.createdAt,
      type: FILTER_TYPE_CODES.Range,
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-31T23:59:59.999Z',
    },
    {
      field: DASHBOARD_FILTER_FIELD_CODES.source,
      type: FILTER_TYPE_CODES.In,
      values: [SOURCE_CODES.linkedin, SOURCE_CODES.telegram],
    },
  ],
};

@ApiTags(API_TAGS.dashboard)
@ApiProtected()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @ApiOperation({
    summary: 'Get the statistics of the applications',
    description: [
      'Counts by status, source and reject reason, the funnel, the activity by days and the applications that wait for a reply too long.',
      `Filters accept a range of ${DASHBOARD_FILTER_FIELD_CODES.createdAt} and a list of ${DASHBOARD_FILTER_FIELD_CODES.source}. Without filters every application is counted.`,
      'The activity shows what was added and sent during the range of dates. The waiting list does not depend on it.',
      'The list of sources does not depend on the chosen sources, so that it can be used to choose them.',
      'Days start at midnight in the given time zone.',
    ].join('\n\n'),
  })
  @ApiBody({
    type: DashboardValidatedDto,
    examples: { default: { value: { filters: [] } }, filtered: { value: REQUEST_EXAMPLE } },
  })
  @ApiOkResponse({ type: DashboardResponseDto })
  @ApiError(
    HttpStatus.BAD_REQUEST,
    'The time zone or a filter is invalid, or a field or a source is unknown',
  )
  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Body() request: DashboardValidatedDto,
  ): Promise<DashboardDto> {
    return this.dashboardService.search(user.sub, request);
  }
}
