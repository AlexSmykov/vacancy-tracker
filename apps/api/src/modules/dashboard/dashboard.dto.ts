import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsTimeZone } from 'class-validator';
import {
  APPLICATION_STATUS_CODES,
  ApplicationRejectCode,
  ApplicationStatus,
  DASHBOARD_WAITING_DAYS,
  DASHBOARD_WAITING_LIMIT,
  DashboardActivityDto,
  DashboardDto,
  DashboardFunnelDto,
  DashboardRejectReasonDto,
  DashboardRequestDto,
  DashboardSourceDto,
  DashboardStatusDto,
  DashboardWaitingDto,
  REJECT_REASON_CODES,
  Source,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { SearchValidatedDto } from '../../core/search/search.dto';
import { ApiTimestamp } from '../../core/swagger/swagger.decorator';
import { DASHBOARD_DEFAULT_TIME_ZONE, DASHBOARD_MAX_DAYS } from './dashboard.const';

const COUNT = { type: 'integer', minimum: 0 } as const;

export class DashboardValidatedDto
  extends PickType(SearchValidatedDto, ['filters'])
  implements DashboardRequestDto
{
  @ApiPropertyOptional({
    default: DASHBOARD_DEFAULT_TIME_ZONE,
    example: 'Europe/Berlin',
    description: 'IANA time zone, decides which day a moment belongs to',
  })
  @IsTimeZone()
  timeZone = DASHBOARD_DEFAULT_TIME_ZONE;
}

export class DashboardStatusResponseDto implements DashboardStatusDto {
  @ApiProperty({ enum: Object.values(APPLICATION_STATUS_CODES) })
  status!: ApplicationStatus;

  @ApiProperty({ ...COUNT, example: 12 })
  count!: number;
}

export class DashboardFunnelResponseDto implements DashboardFunnelDto {
  @ApiProperty({
    ...COUNT,
    description: 'Applications that were ever sent, even if they moved further',
    example: 30,
  })
  applied!: number;

  @ApiProperty({ ...COUNT, description: 'Applications that ever got to an interview', example: 6 })
  interview!: number;

  @ApiProperty({ ...COUNT, description: 'Applications that ever got an offer', example: 1 })
  offer!: number;
}

export class DashboardSourceResponseDto implements DashboardSourceDto {
  @ApiProperty({ enum: Object.values(SOURCE_CODES) })
  sourceCode!: Source;

  @ApiProperty({ ...COUNT, example: 20 })
  total!: number;

  @ApiProperty({ ...COUNT, description: 'How many of them were ever sent', example: 15 })
  applied!: number;

  @ApiProperty({ ...COUNT, description: 'How many of them ever got to an interview', example: 4 })
  interview!: number;
}

export class DashboardRejectReasonResponseDto implements DashboardRejectReasonDto {
  @ApiProperty({ enum: Object.values(REJECT_REASON_CODES) })
  rejectReasonCode!: ApplicationRejectCode;

  @ApiProperty({ ...COUNT, example: 8 })
  count!: number;
}

export class DashboardActivityResponseDto implements DashboardActivityDto {
  @ApiTimestamp({ description: 'The date as 00:00 UTC, Unix time in milliseconds' })
  date!: number;

  @ApiProperty({ ...COUNT, description: 'Applications added during the day', example: 3 })
  found!: number;

  @ApiProperty({ ...COUNT, description: 'Applications sent during the day', example: 2 })
  applied!: number;
}

export class DashboardWaitingResponseDto implements DashboardWaitingDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Frontend developer' })
  position!: string;

  @ApiProperty({ example: 'Acme' })
  companyName!: string;

  @ApiTimestamp({ description: 'When the application was sent, Unix time in milliseconds' })
  appliedAt!: number;
}

export class DashboardResponseDto implements DashboardDto {
  @ApiProperty({ ...COUNT, example: 42 })
  total!: number;

  @ApiProperty({
    type: [DashboardStatusResponseDto],
    description: 'Every status in the order of the pipeline, with zeros',
  })
  statuses!: DashboardStatusResponseDto[];

  @ApiProperty({ type: DashboardFunnelResponseDto })
  funnel!: DashboardFunnelResponseDto;

  @ApiProperty({
    type: [DashboardSourceResponseDto],
    description:
      'The sources that have applications in the period plus the chosen ones, the biggest first',
  })
  sources!: DashboardSourceResponseDto[];

  @ApiProperty({
    type: [DashboardRejectReasonResponseDto],
    description: 'Only the reasons that have applications, the most frequent first',
  })
  rejectReasons!: DashboardRejectReasonResponseDto[];

  @ApiProperty({
    type: [DashboardActivityResponseDto],
    description: `Every day of the period with zeros, the oldest first. Without the start of the period goes from the first activity, without the end up to today, the last ${DASHBOARD_MAX_DAYS} days at most`,
  })
  activity!: DashboardActivityResponseDto[];

  @ApiProperty({
    type: [DashboardWaitingResponseDto],
    description: `Up to ${DASHBOARD_WAITING_LIMIT} applications in the status "applied" for ${DASHBOARD_WAITING_DAYS} days or more, the oldest first`,
  })
  waiting!: DashboardWaitingResponseDto[];

  @ApiProperty({ ...COUNT, description: 'How many applications wait that long', example: 3 })
  waitingTotal!: number;
}
