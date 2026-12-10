import { CatalogCode, Text } from '../../core/validation/validation.decorator';
import { IsOptional, IsUrl, IsUUID, ValidateIf } from 'class-validator';
import {
  APPLICATION_STATUSES,
  ApplicationRejectCode,
  ApplicationRequestDto,
  ApplicationStatus,
  ApplicationStatusChangeDto,
  REJECT_REASON_CODES,
  SOURCE_CODES,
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

  @CatalogCode(SOURCE_CODES)
  sourceCode!: ApplicationRequestDto['sourceCode'];
}

export class ApplicationStatusChangeValidatedDto implements ApplicationStatusChangeDto {
  @CatalogCode(APPLICATION_STATUSES)
  status!: ApplicationStatus;

  @CatalogCode(REJECT_REASON_CODES)
  @ValidateIf((obj) => obj.status === APPLICATION_STATUSES.rejected)
  rejectReasonCode?: ApplicationRejectCode;

  @Text()
  @IsOptional()
  comment!: string | null;
}
