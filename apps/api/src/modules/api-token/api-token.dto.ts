import { ApiTimestamp } from '../../core/swagger/swagger.decorator';
import { Text } from '../../core/validation/validation.decorator';
import { ApiProperty } from '@nestjs/swagger';
import { ApiTokenCreateDto, ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';

export class ApiTokenCreateValidatedDto implements ApiTokenCreateDto {
  @ApiProperty({
    description: 'Shown next to every change made with this token',
    example: 'Claude',
  })
  @Text()
  name!: string;
}

export class ApiTokenResponseDto implements ApiTokenDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Claude' })
  name!: string;

  @ApiTimestamp({ nullable: true, description: 'Unix time in milliseconds, null until first use' })
  lastUsedAt!: number | null;

  @ApiTimestamp()
  createdAt!: number;
}

export class ApiTokenFirstResponseDto extends ApiTokenResponseDto implements ApiTokenFirstDto {
  @ApiProperty({
    description: 'The token itself. It is returned only here, the server keeps just its hash',
    example: 'vt_…',
  })
  token!: string;
}
