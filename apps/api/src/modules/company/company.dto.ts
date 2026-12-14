import { Text } from '../../core/validation/validation.decorator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUrl } from 'class-validator';
import { CompanyDto, CompanyRequestDto } from '@vacancy-tracker/core';

export class CompanyValidatedDto implements CompanyRequestDto {
  @ApiProperty({ example: 'Acme' })
  @Text()
  name!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    format: 'uri',
    example: 'https://example.com/logo.png',
  })
  @Text()
  @IsOptional()
  @IsUrl({ require_protocol: true })
  logoUrl!: string | null;
}

export class CompanyResponseDto implements CompanyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Acme' })
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'uri',
    example: 'https://example.com/logo.png',
  })
  logoUrl!: string | null;
}
