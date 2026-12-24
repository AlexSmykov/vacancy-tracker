import { ApiProperty } from '@nestjs/swagger';
import {
  HealthCheckResult,
  HealthStatusType,
  SERVICE_CODES,
  ServiceCode,
  ServiceHealthStatusType,
} from '@vacancy-tracker/core';

const HEALTH_CHECK_RESULTS: HealthCheckResult[] = ['ok', 'error'];

export class ServiceHealthStatusResponseDto implements ServiceHealthStatusType {
  @ApiProperty({ enum: Object.values(SERVICE_CODES) })
  name!: ServiceCode;

  @ApiProperty({
    enum: HEALTH_CHECK_RESULTS,
    description: 'The service reads Kafka and no message is being retried',
  })
  heartbeat!: HealthCheckResult;
}

export class HealthStatusResponseDto implements HealthStatusType {
  @ApiProperty({ enum: HEALTH_CHECK_RESULTS })
  status!: HealthCheckResult;

  @ApiProperty({ enum: HEALTH_CHECK_RESULTS, description: 'The database responds' })
  database!: HealthCheckResult;

  @ApiProperty({
    enum: HEALTH_CHECK_RESULTS,
    description: 'No outbox event waits for Kafka too long',
  })
  outbox!: HealthCheckResult;

  @ApiProperty({ type: [ServiceHealthStatusResponseDto] })
  services!: ServiceHealthStatusResponseDto[];
}
