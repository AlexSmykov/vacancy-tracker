import { CatalogCode, Text } from '../../core/validation/validation.decorator';
import { IsOptional, IsUrl, IsUUID } from 'class-validator';
import {
  APPLICATION_STATUSES,
  ApplicationRequestDto,
  ApplicationStatus,
  ApplicationStatusChangeDto,
  SOURCES,
} from '@vacancy-tracker/core';

export class ApplicationValidatedDto implements ApplicationRequestDto {
  @Text()
  position!: string;

  @Text()
  @IsUrl({ require_protocol: true })
  vacancyLink!: string;

  @Text()
  @IsOptional()
  @IsUrl({ require_protocol: true })
  resumeLink!: string | null;

  @Text()
  @IsOptional()
  note!: string | null;

  @IsUUID()
  companyId!: string;

  @CatalogCode(SOURCES)
  sourceCode!: ApplicationRequestDto['sourceCode'];
}

export class ApplicationStatusChangeValidatedDto implements ApplicationStatusChangeDto {
  @CatalogCode(APPLICATION_STATUSES)
  status!: ApplicationStatus;

  @Text()
  @IsOptional()
  comment!: string | null;
}
