import { EditorResponseDto } from '../../core/editor/editor.dto';
import { ApiTimestamp } from '../../core/swagger/swagger.decorator';
import { CatalogCode, Text } from '../../core/validation/validation.decorator';
import { CompanyResponseDto } from '../company/company.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUrl, IsUUID } from 'class-validator';
import {
  APPLICATION_STATUS_CODES,
  ApplicationDto,
  ApplicationFullDto,
  ApplicationRejectCode,
  ApplicationRequestDto,
  ApplicationStatus,
  ApplicationStatusChangeDto,
  ApplicationStatusDto,
  REJECT_REASON_CODES,
  Source,
  SOURCE_CODES,
} from '@vacancy-tracker/core';

export class ApplicationValidatedDto implements ApplicationRequestDto {
  @ApiProperty({ example: 'Frontend developer' })
  @Text()
  position!: string;

  @ApiProperty({
    format: 'uri',
    description: 'Must be unique among the applications of the user',
    example: 'https://example.com/jobs/frontend-developer',
  })
  @Text()
  @IsUrl({ require_protocol: true })
  vacancyLink!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    format: 'uri',
    example: 'https://example.com/resume.pdf',
  })
  @Text()
  @IsOptional()
  @IsUrl({ require_protocol: true })
  resumeLink!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Remote, B2B contract' })
  @Text()
  @IsOptional()
  note!: string | null;

  @ApiProperty({ format: 'uuid', description: 'Id of a company of the user' })
  @IsUUID()
  companyId!: string;

  @ApiProperty({ example: SOURCE_CODES.linkedin })
  @CatalogCode(SOURCE_CODES)
  sourceCode!: ApplicationRequestDto['sourceCode'];
}

export class ApplicationStatusChangeValidatedDto implements ApplicationStatusChangeDto {
  @ApiProperty({
    description: 'Must differ from the current status',
    example: APPLICATION_STATUS_CODES.applied,
  })
  @CatalogCode(APPLICATION_STATUS_CODES)
  status!: ApplicationStatus;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Required for the status "rejected", must be empty for any other status',
    example: null,
  })
  @IsOptional()
  @CatalogCode(REJECT_REASON_CODES)
  rejectReasonCode!: ApplicationRejectCode | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Comment for the status history record',
    example: 'Sent the resume',
  })
  @Text()
  @IsOptional()
  comment!: string | null;
}

export class ApplicationStatusResponseDto implements ApplicationStatusDto {
  @ApiProperty({ enum: Object.values(APPLICATION_STATUS_CODES) })
  status!: ApplicationStatus;

  @ApiTimestamp()
  editedAt!: number;

  @ApiProperty({ type: EditorResponseDto })
  editedBy!: EditorResponseDto;

  @ApiProperty({ type: String, nullable: true, example: 'Sent the resume' })
  comment!: string | null;
}

export class ApplicationResponseDto implements ApplicationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Frontend developer' })
  position!: string;

  @ApiProperty({ enum: Object.values(APPLICATION_STATUS_CODES) })
  status!: ApplicationStatus;

  @ApiProperty({ format: 'uri', example: 'https://example.com/jobs/frontend-developer' })
  vacancyLink!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'uri',
    example: 'https://example.com/resume.pdf',
  })
  resumeLink!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Remote, B2B contract' })
  note!: string | null;

  @ApiProperty({ type: CompanyResponseDto })
  company!: CompanyResponseDto;

  @ApiProperty({ enum: Object.values(SOURCE_CODES) })
  sourceCode!: Source;

  @ApiTimestamp()
  createdAt!: number;

  @ApiTimestamp()
  updatedAt!: number;

  @ApiProperty({ type: EditorResponseDto, description: 'Who made the last change' })
  editedBy!: EditorResponseDto;

  @ApiProperty({
    enum: Object.values(REJECT_REASON_CODES),
    nullable: true,
    description: 'Filled only in the status "rejected"',
    example: null,
  })
  rejectReasonCode!: ApplicationRejectCode | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  rejectComment!: string | null;
}

export class ApplicationFullResponseDto
  extends ApplicationResponseDto
  implements ApplicationFullDto
{
  @ApiProperty({ type: [ApplicationStatusResponseDto] })
  statusHistory!: ApplicationStatusResponseDto[];
}
