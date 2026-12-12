import { Text } from '../../core/validation/validation.decorator';
import { ApiTokenCreateDto } from '@vacancy-tracker/core';

export class ApiTokenCreateValidatedDto implements ApiTokenCreateDto {
  @Text()
  name!: string;
}
