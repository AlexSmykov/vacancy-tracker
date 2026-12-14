import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiParam,
  ApiProperty,
  ApiPropertyOptions,
  ApiResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from './swagger.dto';

const TIMESTAMP_EXAMPLE = Date.UTC(2026, 11, 14, 10);

export const ApiError = (status: HttpStatus, description: string) =>
  ApiResponse({ status, description, type: ErrorResponseDto });

export const ApiProtected = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiError(HttpStatus.UNAUTHORIZED, 'Access token or API token is missing or invalid'),
  );

export const ApiIdParam = (description: string) =>
  ApiParam({ name: 'id', format: 'uuid', description });

export const ApiTimestamp = (options: ApiPropertyOptions = {}) =>
  ApiProperty({
    type: Number,
    description: 'Unix time in milliseconds',
    example: TIMESTAMP_EXAMPLE,
    ...options,
  } as ApiPropertyOptions);
