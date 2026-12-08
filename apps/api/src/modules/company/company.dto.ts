import { Text } from '../../core/validation/validation.decorator';
import { IsOptional, IsUrl } from 'class-validator';
import { CompanyRequestDto } from '@vacancy-tracker/core';

export class CompanyValidatedDto implements CompanyRequestDto {
  @Text()
  name!: string;

  @Text()
  @IsOptional()
  @IsUrl({ require_protocol: true })
  logoUrl!: string | null;
}
