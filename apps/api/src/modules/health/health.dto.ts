import { ApiProperty } from '@nestjs/swagger';
import { HealthStatusType } from '@vacancy-tracker/core';

const HEALTH_STATUSES: HealthStatusType['status'][] = ['ok', 'error'];

export class HealthStatusResponseDto implements HealthStatusType {
  @ApiProperty({ enum: HEALTH_STATUSES })
  status!: HealthStatusType['status'];
}
