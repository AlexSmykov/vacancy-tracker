import { ApiToken } from '../../generated/prisma/client';
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';

export function toApiTokenFirstDto(apiToken: ApiToken, apiTokenString: string): ApiTokenFirstDto {
  return { ...toApiTokenDto(apiToken), token: apiTokenString };
}

export function toApiTokenDto(apiToken: ApiToken): ApiTokenDto {
  return {
    id: apiToken.id,
    name: apiToken.name,
    lastUsedAt: apiToken.lastUsedAt?.getTime() ?? null,
    createdAt: apiToken.createdAt.getTime(),
  };
}
