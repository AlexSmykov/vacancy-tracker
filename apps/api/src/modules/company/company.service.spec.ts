import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  CompanyDto,
  CompanyRequestDto,
  EDITOR_TYPE_CODES,
  EditorDto,
  Search,
} from '@vacancy-tracker/core';
import { Company, Prisma } from '../../generated/prisma/client';
import { PRISMA_ERROR_CODES } from '../../prisma/prisma.const';
import { PrismaService } from '../../prisma/prisma.service';
import { CompanyService } from './company.service';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const USER_ID = 'user-id';
const USER_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.user, tokenName: null };
const TOKEN_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' };

const company: Company = {
  id: 'company-id',
  userId: USER_ID,
  name: 'Company',
  notes: 'private notes',
  logoUrl: 'https://example.com/logo.png',
  createdAt: NOW,
  updatedAt: NOW,
  editedBy: EDITOR_TYPE_CODES.user,
  editedByTokenName: null,
};

const companyDto: CompanyDto = {
  id: 'company-id',
  name: 'Company',
  logoUrl: 'https://example.com/logo.png',
};

const dto: CompanyRequestDto = {
  name: 'Company',
  logoUrl: 'https://example.com/logo.png',
};

describe('CompanyService', () => {
  let companyService: CompanyService;

  const prisma = {
    company: { findMany: jest.fn(), count: jest.fn(), create: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [CompanyService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    companyService = module.get<CompanyService>(CompanyService);
  });

  describe('search', () => {
    const search: Search = {
      pagination: { page: 1, pageSize: 20 },
      sorting: { sortBy: 'name', sortOrder: 'asc' },
      filters: [],
    };

    beforeEach(() => {
      prisma.company.findMany.mockResolvedValue([company]);
      prisma.company.count.mockResolvedValue(1);
    });

    it('looks only among the companies of the user', async () => {
      await companyService.search(USER_ID, search);

      const { where } = prisma.company.findMany.mock.calls[0][0];

      expect(where.AND).toContainEqual({ userId: USER_ID });
      expect(prisma.company.count).toHaveBeenCalledWith({ where });
    });

    it('returns the page with companies in the public form', async () => {
      const result = await companyService.search(USER_ID, search);

      expect(result).toEqual({ items: [companyDto], total: 1, page: 1, pageSize: 20 });
    });
  });

  describe('create', () => {
    it('binds the company to the user', async () => {
      prisma.company.create.mockResolvedValue(company);

      await companyService.create(USER_ID, dto, USER_EDITOR);

      expect(prisma.company.create).toHaveBeenCalledWith({
        data: {
          name: dto.name,
          logoUrl: dto.logoUrl,
          editedBy: EDITOR_TYPE_CODES.user,
          editedByTokenName: null,
          user: { connect: { id: USER_ID } },
        },
      });
    });

    it('records who created the company', async () => {
      prisma.company.create.mockResolvedValue(company);

      await companyService.create(USER_ID, dto, TOKEN_EDITOR);

      const { data } = prisma.company.create.mock.calls[0][0];

      expect(data).toMatchObject({
        editedBy: EDITOR_TYPE_CODES.apiToken,
        editedByTokenName: 'Claude',
      });
    });

    it('returns the company in the public form', async () => {
      prisma.company.create.mockResolvedValue(company);

      await expect(companyService.create(USER_ID, dto, USER_EDITOR)).resolves.toEqual(companyDto);
    });

    it('throws 409 when the user already has a company with this name', async () => {
      prisma.company.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: PRISMA_ERROR_CODES.unique,
          clientVersion: 'test',
        }),
      );

      await expect(companyService.create(USER_ID, dto, USER_EDITOR)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('passes other errors as they are', async () => {
      const error = new Error('Connection lost');

      prisma.company.create.mockRejectedValue(error);

      await expect(companyService.create(USER_ID, dto, USER_EDITOR)).rejects.toBe(error);
    });
  });
});
