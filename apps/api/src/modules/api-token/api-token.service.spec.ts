import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ApiTokenDto, EDITOR_TYPE_CODES, MINUTE_MS } from '@vacancy-tracker/core';
import { createHash } from 'node:crypto';
import { ApiToken, Prisma } from '../../generated/prisma/client';
import { PRISMA_ERROR_CODES } from '../../prisma/prisma.const';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiTokenService } from './api-token.service';

const NOW = new Date('2026-12-12T10:00:00.000Z');
const USER_ID = 'user-id';
const API_TOKEN_ID = 'api-token-id';
const TOKEN = 'vt_token';

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const apiToken: ApiToken = {
  id: API_TOKEN_ID,
  userId: USER_ID,
  name: 'Claude',
  tokenHash: 'token-hash',
  lastUsedAt: null,
  createdAt: NOW,
};

const apiTokenDto: ApiTokenDto = {
  id: API_TOKEN_ID,
  name: 'Claude',
  lastUsedAt: null,
  createdAt: NOW.getTime(),
};

describe('ApiTokenService', () => {
  let apiTokenService: ApiTokenService;

  const prisma = {
    apiToken: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'], now: NOW });

    const module: TestingModule = await Test.createTestingModule({
      providers: [ApiTokenService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    apiTokenService = module.get<ApiTokenService>(ApiTokenService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('create', () => {
    beforeEach(() => {
      prisma.apiToken.create.mockResolvedValue(apiToken);
    });

    it('returns the token with the prefix', async () => {
      const result = await apiTokenService.create(USER_ID, { name: 'Claude' });

      expect(result).toEqual({ ...apiTokenDto, token: expect.stringMatching(/^vt_.{43}$/) });
    });

    it('stores the hash instead of the token', async () => {
      const result = await apiTokenService.create(USER_ID, { name: 'Claude' });

      expect(prisma.apiToken.create).toHaveBeenCalledWith({
        data: { name: 'Claude', userId: USER_ID, tokenHash: sha256(result.token) },
      });
    });

    it('creates a different token every time', async () => {
      const first = await apiTokenService.create(USER_ID, { name: 'Claude' });
      const second = await apiTokenService.create(USER_ID, { name: 'Claude' });

      expect(first.token).not.toBe(second.token);
    });
  });

  describe('getList', () => {
    it('returns tokens of the user, newest first', async () => {
      prisma.apiToken.findMany.mockResolvedValue([
        { ...apiToken, lastUsedAt: NOW },
        { ...apiToken, id: 'second-id' },
      ]);

      const result = await apiTokenService.getList(USER_ID);

      expect(result).toEqual([
        { ...apiTokenDto, lastUsedAt: NOW.getTime() },
        { ...apiTokenDto, id: 'second-id' },
      ]);
      expect(prisma.apiToken.findMany).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('authenticate', () => {
    const stored = {
      id: API_TOKEN_ID,
      name: 'Claude',
      lastUsedAt: null as Date | null,
      user: { id: USER_ID, email: 'awd@awd.awd' },
    };

    it('finds the token by its hash and returns the owner with the token as the editor', async () => {
      prisma.apiToken.findUnique.mockResolvedValue(stored);

      const result = await apiTokenService.authenticate(TOKEN);

      expect(result).toEqual({
        sub: USER_ID,
        email: 'awd@awd.awd',
        editor: { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' },
      });
      expect(prisma.apiToken.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tokenHash: sha256(TOKEN) } }),
      );
    });

    it('returns null for an unknown token', async () => {
      prisma.apiToken.findUnique.mockResolvedValue(null);

      const result = await apiTokenService.authenticate(TOKEN);

      expect(result).toBeNull();
      expect(prisma.apiToken.updateMany).not.toHaveBeenCalled();
    });

    it('saves the usage time on the first use', async () => {
      prisma.apiToken.findUnique.mockResolvedValue(stored);

      await apiTokenService.authenticate(TOKEN);

      expect(prisma.apiToken.updateMany).toHaveBeenCalledWith({
        where: { id: API_TOKEN_ID },
        data: { lastUsedAt: NOW },
      });
    });

    it('saves the usage time when the previous one is old enough', async () => {
      prisma.apiToken.findUnique.mockResolvedValue({
        ...stored,
        lastUsedAt: new Date(NOW.getTime() - MINUTE_MS),
      });

      await apiTokenService.authenticate(TOKEN);

      expect(prisma.apiToken.updateMany).toHaveBeenCalledWith({
        where: { id: API_TOKEN_ID },
        data: { lastUsedAt: NOW },
      });
    });

    it('does not save the usage time again within a minute', async () => {
      prisma.apiToken.findUnique.mockResolvedValue({
        ...stored,
        lastUsedAt: new Date(NOW.getTime() - MINUTE_MS + 1),
      });

      await apiTokenService.authenticate(TOKEN);

      expect(prisma.apiToken.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('deletes the token of the user', async () => {
      prisma.apiToken.delete.mockResolvedValue(apiToken);

      await apiTokenService.delete(USER_ID, API_TOKEN_ID);

      expect(prisma.apiToken.delete).toHaveBeenCalledWith({
        where: { id: API_TOKEN_ID, userId: USER_ID },
      });
    });

    it('throws NotFoundException when the token does not exist', async () => {
      prisma.apiToken.delete.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Prisma error', {
          code: PRISMA_ERROR_CODES.notFound,
          clientVersion: 'test',
        }),
      );

      await expect(apiTokenService.delete(USER_ID, API_TOKEN_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
