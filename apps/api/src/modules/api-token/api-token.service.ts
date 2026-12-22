import { Injectable } from '@nestjs/common';
import {
  ApiTokenCreateDto,
  ApiTokenDto,
  ApiTokenFirstDto,
  EDITOR_TYPE_CODES,
} from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { randomBytes } from 'node:crypto';
import { hashToken } from '../../core/hash/hash.utils';
import { toApiTokenDto, toApiTokenFirstDto } from './api-token.transform';
import { toHttpError } from '../../prisma/prisma.utils';
import { AuthenticatedUser } from '../auth/auth.type';
import { API_TOKEN_LAST_USED_UPDATE_INTERVAL_MS, API_TOKEN_PREFIX } from './api-token.const';

@Injectable()
export class ApiTokenService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: ApiTokenCreateDto): Promise<ApiTokenFirstDto> {
    try {
      const apiTokenString = API_TOKEN_PREFIX + randomBytes(32).toString('base64url');

      return toApiTokenFirstDto(
        await this.prisma.apiToken.create({
          data: {
            name: dto.name,
            userId,
            tokenHash: hashToken(apiTokenString),
          },
        }),
        apiTokenString,
      );
    } catch (error) {
      throw toHttpError(error, { notFound: 'User with this id not found' });
    }
  }

  async getList(userId: string): Promise<ApiTokenDto[]> {
    return (
      await this.prisma.apiToken.findMany({
        where: {
          userId,
        },
        orderBy: { createdAt: 'desc' },
      })
    ).map(toApiTokenDto);
  }

  async authenticate(token: string): Promise<AuthenticatedUser | null> {
    const apiToken = await this.prisma.apiToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        name: true,
        lastUsedAt: true,
        user: { select: { id: true, email: true } },
      },
    });

    if (!apiToken) {
      return null;
    }

    const now = Date.now();
    const lastUsedAt = apiToken.lastUsedAt?.getTime() ?? 0;

    if (now - lastUsedAt >= API_TOKEN_LAST_USED_UPDATE_INTERVAL_MS) {
      await this.prisma.apiToken.updateMany({
        where: { id: apiToken.id },
        data: { lastUsedAt: new Date(now) },
      });
    }

    return {
      sub: apiToken.user.id,
      email: apiToken.user.email,
      editor: { type: EDITOR_TYPE_CODES.apiToken, tokenName: apiToken.name },
    };
  }

  async delete(userId: string, apiTokenId: string): Promise<void> {
    try {
      await this.prisma.apiToken.delete({
        where: {
          id: apiTokenId,
          userId,
        },
      });
    } catch (error) {
      throw toHttpError(error, { notFound: 'Api token not found, id or userId is incorrect' });
    }
  }
}
