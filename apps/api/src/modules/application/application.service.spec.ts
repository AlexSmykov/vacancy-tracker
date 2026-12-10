import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  APPLICATION_STATUSES,
  ApplicationDto,
  ApplicationRequestDto,
  Search,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { Prisma } from '../../generated/prisma/client';
import { PRISMA_ERROR_CODES } from '../../prisma/prisma.const';
import { PrismaService } from '../../prisma/prisma.service';
import { APPLICATION_INCLUDE } from './application.const';
import { ApplicationService } from './application.service';
import { ApplicationWithRefs } from './application.type';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const USER_ID = 'user-id';
const APPLICATION_ID = 'application-id';
const COMPANY_ID = 'company-id';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('Prisma error', { code, clientVersion: 'test' });

const application: ApplicationWithRefs = {
  id: APPLICATION_ID,
  userId: USER_ID,
  companyId: COMPANY_ID,
  sourceId: 'source-id',
  rejectReasonId: null,
  position: 'Frontend developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'note',
  rejectComment: null,
  createdAt: NOW,
  updatedAt: NOW,
  company: {
    id: COMPANY_ID,
    userId: USER_ID,
    name: 'Company',
    notes: 'private notes',
    logoUrl: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  source: { id: 'source-id', name: 'Telegram', code: SOURCE_CODES.telegram },
};

const applicationDto: ApplicationDto = {
  id: APPLICATION_ID,
  position: 'Frontend developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'note',
  company: { id: COMPANY_ID, name: 'Company', logoUrl: null },
  sourceCode: SOURCE_CODES.telegram,
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
};

const dto: ApplicationRequestDto = {
  position: 'Frontend developer',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'note',
  companyId: COMPANY_ID,
  sourceCode: SOURCE_CODES.telegram,
};

describe('ApplicationService', () => {
  let applicationService: ApplicationService;

  const prisma = {
    application: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [ApplicationService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    applicationService = module.get<ApplicationService>(ApplicationService);
  });

  describe('search', () => {
    const search: Search = {
      pagination: { page: 1, pageSize: 20 },
      sorting: { sortBy: 'createdAt', sortOrder: 'desc' },
      filters: [],
    };

    beforeEach(() => {
      prisma.application.findMany.mockResolvedValue([application]);
      prisma.application.count.mockResolvedValue(1);
    });

    it('looks only among the applications of the user', async () => {
      await applicationService.search(USER_ID, search);

      const { where } = prisma.application.findMany.mock.calls[0][0];

      expect(where.AND).toContainEqual({ userId: USER_ID });
      expect(prisma.application.count).toHaveBeenCalledWith({ where });
    });

    it('returns the page with applications in the public form', async () => {
      const result = await applicationService.search(USER_ID, search);

      expect(result).toEqual({ items: [applicationDto], total: 1, page: 1, pageSize: 20 });
    });
  });

  describe('get', () => {
    it('looks for the application of the user', async () => {
      prisma.application.findUnique.mockResolvedValue(application);

      await applicationService.get(USER_ID, APPLICATION_ID);

      expect(prisma.application.findUnique).toHaveBeenCalledWith({
        where: { id: APPLICATION_ID, userId: USER_ID },
        include: APPLICATION_INCLUDE,
      });
    });

    it('returns the application in the public form', async () => {
      prisma.application.findUnique.mockResolvedValue(application);

      await expect(applicationService.get(USER_ID, APPLICATION_ID)).resolves.toEqual(
        applicationDto,
      );
    });

    it('throws 404 when the application is not found', async () => {
      prisma.application.findUnique.mockResolvedValue(null);

      await expect(applicationService.get(USER_ID, APPLICATION_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('binds the application to the user', async () => {
      prisma.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto);

      const { data } = prisma.application.create.mock.calls[0][0];

      expect(data.user).toEqual({ connect: { id: USER_ID } });
    });

    it('connects only a company of the user', async () => {
      prisma.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto);

      const { data } = prisma.application.create.mock.calls[0][0];

      expect(data.company).toEqual({ connect: { id: COMPANY_ID, userId: USER_ID } });
    });

    it('connects the source by its code', async () => {
      prisma.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto);

      const { data } = prisma.application.create.mock.calls[0][0];

      expect(data.source).toEqual({ connect: { code: SOURCE_CODES.telegram } });
    });

    it('writes the first status history record together with the application', async () => {
      prisma.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto);

      const { data } = prisma.application.create.mock.calls[0][0];

      expect(data.statusHistories).toEqual({
        create: { fromStatus: null, toStatus: APPLICATION_STATUSES.found, comment: null },
      });
    });

    it('returns the application in the public form', async () => {
      prisma.application.create.mockResolvedValue(application);

      await expect(applicationService.create(USER_ID, dto)).resolves.toEqual(applicationDto);
    });

    it('throws 404 when the company is not found', async () => {
      prisma.application.create.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(applicationService.create(USER_ID, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws 409 when the vacancy link is already used', async () => {
      prisma.application.create.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.unique));

      await expect(applicationService.create(USER_ID, dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('passes other errors as they are', async () => {
      const error = new Error('Connection lost');

      prisma.application.create.mockRejectedValue(error);

      await expect(applicationService.create(USER_ID, dto)).rejects.toBe(error);
    });
  });

  describe('update', () => {
    it('updates only the application of the user', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto);

      const { where } = prisma.application.update.mock.calls[0][0];

      expect(where).toEqual({ id: APPLICATION_ID, userId: USER_ID });
    });

    it('connects only a company of the user', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto);

      const { data } = prisma.application.update.mock.calls[0][0];

      expect(data.company).toEqual({ connect: { id: COMPANY_ID, userId: USER_ID } });
    });

    it('does not change the owner of the application', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto);

      const { data } = prisma.application.update.mock.calls[0][0];

      expect(data).not.toHaveProperty('user');
      expect(data).not.toHaveProperty('userId');
    });

    it('returns the application in the public form', async () => {
      prisma.application.update.mockResolvedValue(application);

      await expect(applicationService.update(USER_ID, APPLICATION_ID, dto)).resolves.toEqual(
        applicationDto,
      );
    });

    it('throws 404 when the application or the company is not found', async () => {
      prisma.application.update.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(applicationService.update(USER_ID, APPLICATION_ID, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws 409 when the vacancy link is already used', async () => {
      prisma.application.update.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.unique));

      await expect(applicationService.update(USER_ID, APPLICATION_ID, dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('deletes only the application of the user', async () => {
      await applicationService.remove(USER_ID, APPLICATION_ID);

      expect(prisma.application.delete).toHaveBeenCalledWith({
        where: { id: APPLICATION_ID, userId: USER_ID },
      });
    });

    it('throws 404 when the application is not found', async () => {
      prisma.application.delete.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(applicationService.remove(USER_ID, APPLICATION_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
