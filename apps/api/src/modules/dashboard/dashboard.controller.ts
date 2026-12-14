import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardDto } from '@vacancy-tracker/core';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { ApiError, ApiProtected } from '../../core/swagger/swagger.decorator';
import { CurrentUser } from '../auth/auth.decorator';
import { AuthenticatedUser } from '../auth/auth.type';
import { DashboardResponseDto, DashboardValidatedDto } from './dashboard.dto';
import { DashboardService } from './dashboard.service';

@ApiTags(API_TAGS.dashboard)
@ApiProtected()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @ApiOperation({
    summary: 'Get the statistics of the applications',
    description: [
      'Counts by status, source and reject reason, the funnel, the activity by weeks and the applications that wait for a reply too long.',
      'The period limits the applications by the date they were added. The weeks and the waiting list do not depend on the period.',
      'The list of sources does not depend on the chosen sources, so that it can be used to choose them.',
      'Weeks start on Monday in UTC.',
    ].join('\n\n'),
  })
  @ApiOkResponse({ type: DashboardResponseDto })
  @ApiError(HttpStatus.BAD_REQUEST, 'The period or a source is unknown')
  @Get()
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Query() request: DashboardValidatedDto,
  ): Promise<DashboardDto> {
    return this.dashboardService.get(user.sub, request);
  }
}
