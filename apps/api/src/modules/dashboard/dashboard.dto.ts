import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsOptional } from 'class-validator';
import {
  APPLICATION_STATUSES,
  ApplicationRejectCode,
  ApplicationStatus,
  DASHBOARD_PERIODS,
  DASHBOARD_WAITING_DAYS,
  DASHBOARD_WAITING_LIMIT,
  DASHBOARD_WEEK_COUNT,
  DashboardDto,
  DashboardFunnelDto,
  DashboardPeriod,
  DashboardRejectReasonDto,
  DashboardRequestDto,
  DashboardSourceDto,
  DashboardStatusDto,
  DashboardWaitingDto,
  DashboardWeekDto,
  REJECT_REASON_CODES,
  Source,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { ApiTimestamp } from '../../core/swagger/swagger.decorator';
import { CatalogCode } from '../../core/validation/validation.decorator';

const COUNT = { type: 'integer', minimum: 0 } as const;

export class DashboardValidatedDto implements DashboardRequestDto {
  @ApiPropertyOptional({
    default: DASHBOARD_PERIODS.all,
    description: 'Takes only the applications added during the period',
  })
  @IsOptional()
  @CatalogCode(DASHBOARD_PERIODS)
  period: DashboardPeriod = DASHBOARD_PERIODS.all;

  @ApiPropertyOptional({
    enum: Object.values(SOURCE_CODES),
    isArray: true,
    description: 'Takes only the applications from these sources, empty means every source',
  })
  @IsOptional()
  @Transform(({ value }: TransformFnParams): unknown => (Array.isArray(value) ? value : [value]))
  @IsArray()
  @ArrayUnique()
  @IsIn(Object.values(SOURCE_CODES), { each: true })
  sourceCodes: Source[] = [];
}

export class DashboardStatusResponseDto implements DashboardStatusDto {
  @ApiProperty({ enum: Object.values(APPLICATION_STATUSES) })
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

export class DashboardWeekResponseDto implements DashboardWeekDto {
  @ApiTimestamp({ description: 'Monday 00:00 UTC of the week, Unix time in milliseconds' })
  weekStart!: number;

  @ApiProperty({ ...COUNT, description: 'Applications added during the week', example: 7 })
  found!: number;

  @ApiProperty({ ...COUNT, description: 'Applications sent during the week', example: 5 })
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
    type: [DashboardWeekResponseDto],
    description: `The last ${DASHBOARD_WEEK_COUNT} weeks including the current one, the oldest first`,
  })
  weeks!: DashboardWeekResponseDto[];

  @ApiProperty({
    type: [DashboardWaitingResponseDto],
    description: `Up to ${DASHBOARD_WAITING_LIMIT} applications in the status "applied" for ${DASHBOARD_WAITING_DAYS} days or more, the oldest first`,
  })
  waiting!: DashboardWaitingResponseDto[];

  @ApiProperty({ ...COUNT, description: 'How many applications wait that long', example: 3 })
  waitingTotal!: number;
}
