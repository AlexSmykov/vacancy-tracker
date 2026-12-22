import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  APP_EVENT_TYPE_CODES,
  APPLICATION_STATUS_CODES,
  ApplicationDto,
  ApplicationRequestDto,
  ApplicationStatusChangeDto,
  EDITOR_TYPE_CODES,
  EditorDto,
  REJECT_REASON_CODES,
  Search,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { CACHE_CODES } from '../../cache/cache.const';
import { CacheService } from '../../cache/cache.service';
import { Prisma, StatusHistory } from '../../generated/prisma/client';
import { PRISMA_ERROR_CODES } from '../../prisma/prisma.const';
import { PrismaService } from '../../prisma/prisma.service';
import { ApplicationService } from './application.service';
import { ApplicationWithRefs } from './application.type';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const LATER = new Date('2026-12-09T10:00:00.000Z');
const USER_ID = 'user-id';
const APPLICATION_ID = 'application-id';
const COMPANY_ID = 'company-id';
const USER_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.user, tokenName: null };
const TOKEN_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' };
const TOKEN_EDITOR_DATA = { editedBy: EDITOR_TYPE_CODES.apiToken, editedByTokenName: 'Claude' };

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
  editedBy: EDITOR_TYPE_CODES.user,
  editedByTokenName: null,
  company: {
    id: COMPANY_ID,
    userId: USER_ID,
    name: 'Company',
    notes: 'private notes',
    logoUrl: null,
    createdAt: NOW,
    updatedAt: NOW,
    editedBy: EDITOR_TYPE_CODES.user,
    editedByTokenName: null,
  },
  source: { id: 'source-id', name: 'Telegram', code: SOURCE_CODES.telegram },
  rejectReason: null,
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
  createdAt: NOW.getTime(),
  updatedAt: NOW.getTime(),
  editedBy: USER_EDITOR,
  rejectReasonCode: null,
  rejectComment: null,
};

const dto: ApplicationRequestDto = {
  position: 'Frontend developer',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'note',
  companyId: COMPANY_ID,
  sourceCode: SOURCE_CODES.telegram,
};

const EVENT_USER = { email: 'user@example.com', emailNotifications: true };

describe('ApplicationService', () => {
  let applicationService: ApplicationService;

  const tx = {
    application: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    statusHistory: {
      create: jest.fn(),
    },
    user: {
      findUniqueOrThrow: jest.fn(),
    },
    outboxEvent: {
      create: jest.fn(),
    },
  };

  const prisma = {
    $transaction: jest.fn(),
    application: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const cache = {
    invalidate: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.user.findUniqueOrThrow.mockResolvedValue(EVENT_USER);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationService,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: cache },
      ],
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
    const statusHistories: StatusHistory[] = [
      {
        id: 'history-1',
        applicationId: APPLICATION_ID,
        fromStatus: null,
        toStatus: APPLICATION_STATUS_CODES.found,
        comment: null,
        createdAt: NOW,
        editedBy: EDITOR_TYPE_CODES.user,
        editedByTokenName: null,
      },
      {
        id: 'history-2',
        applicationId: APPLICATION_ID,
        fromStatus: APPLICATION_STATUS_CODES.found,
        toStatus: APPLICATION_STATUS_CODES.applied,
        comment: 'Sent CV',
        createdAt: LATER,
        ...TOKEN_EDITOR_DATA,
      },
    ];

    beforeEach(() => {
      prisma.application.findUnique.mockResolvedValue({ ...application, statusHistories });
    });

    it('looks for the application of the user', async () => {
      await applicationService.get(USER_ID, APPLICATION_ID);

      const { where } = prisma.application.findUnique.mock.calls[0][0];

      expect(where).toEqual({ id: APPLICATION_ID, userId: USER_ID });
    });

    it('asks for the status history from the oldest record to the newest', async () => {
      await applicationService.get(USER_ID, APPLICATION_ID);

      const { include } = prisma.application.findUnique.mock.calls[0][0];

      expect(include.statusHistories).toEqual({ orderBy: { createdAt: 'asc' } });
    });

    it('returns the application in the public form with its status history', async () => {
      await expect(applicationService.get(USER_ID, APPLICATION_ID)).resolves.toEqual({
        ...applicationDto,
        statusHistory: [
          {
            status: APPLICATION_STATUS_CODES.found,
            editedAt: NOW.getTime(),
            editedBy: USER_EDITOR,
            comment: null,
          },
          {
            status: APPLICATION_STATUS_CODES.applied,
            editedAt: LATER.getTime(),
            editedBy: TOKEN_EDITOR,
            comment: 'Sent CV',
          },
        ],
      });
    });

    it('returns the reject reason of a rejected application', async () => {
      prisma.application.findUnique.mockResolvedValue({
        ...application,
        status: APPLICATION_STATUS_CODES.rejected,
        rejectReasonId: 'reject-reason-id',
        rejectComment: 'No fit',
        rejectReason: {
          id: 'reject-reason-id',
          name: 'Other',
          code: REJECT_REASON_CODES.other,
        },
        statusHistories: [],
      });

      await expect(applicationService.get(USER_ID, APPLICATION_ID)).resolves.toEqual({
        ...applicationDto,
        status: APPLICATION_STATUS_CODES.rejected,
        rejectReasonCode: REJECT_REASON_CODES.other,
        rejectComment: 'No fit',
        statusHistory: [],
      });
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
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, USER_EDITOR);

      const { data } = tx.application.create.mock.calls[0][0];

      expect(data.user).toEqual({ connect: { id: USER_ID } });
    });

    it('connects only a company of the user', async () => {
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, USER_EDITOR);

      const { data } = tx.application.create.mock.calls[0][0];

      expect(data.company).toEqual({ connect: { id: COMPANY_ID, userId: USER_ID } });
    });

    it('connects the source by its code', async () => {
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, USER_EDITOR);

      const { data } = tx.application.create.mock.calls[0][0];

      expect(data.source).toEqual({ connect: { code: SOURCE_CODES.telegram } });
    });

    it('records who created the application and its first status', async () => {
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, TOKEN_EDITOR);

      const { data } = tx.application.create.mock.calls[0][0];

      expect(data).toMatchObject(TOKEN_EDITOR_DATA);
      expect(data.statusHistories.create).toMatchObject(TOKEN_EDITOR_DATA);
    });

    it('returns who edited the application last', async () => {
      tx.application.create.mockResolvedValue({ ...application, ...TOKEN_EDITOR_DATA });

      const result = await applicationService.create(USER_ID, dto, TOKEN_EDITOR);

      expect(result.editedBy).toEqual(TOKEN_EDITOR);
    });

    it('writes the first status history record together with the application', async () => {
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, USER_EDITOR);

      const { data } = tx.application.create.mock.calls[0][0];

      expect(data.statusHistories).toEqual({
        create: {
          fromStatus: null,
          toStatus: APPLICATION_STATUS_CODES.found,
          comment: null,
          editedBy: EDITOR_TYPE_CODES.user,
          editedByTokenName: null,
        },
      });
    });

    it('returns the application in the public form', async () => {
      tx.application.create.mockResolvedValue(application);

      await expect(applicationService.create(USER_ID, dto, USER_EDITOR)).resolves.toEqual(
        applicationDto,
      );
    });

    it('writes the event about the new application in the same transaction', async () => {
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, TOKEN_EDITOR);

      expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.create).toHaveBeenCalledWith({
        data: {
          type: APP_EVENT_TYPE_CODES.applicationCreated,
          payload: {
            userId: USER_ID,
            userEmail: EVENT_USER.email,
            emailNotifications: EVENT_USER.emailNotifications,
            applicationId: APPLICATION_ID,
            position: 'Frontend developer',
            companyName: 'Company',
            editor: TOKEN_EDITOR,
          },
        },
      });
    });

    it('does not create the application when the event can not be written', async () => {
      const error = new Error('Connection lost');

      tx.application.create.mockResolvedValue(application);
      tx.outboxEvent.create.mockRejectedValue(error);

      await expect(applicationService.create(USER_ID, dto, USER_EDITOR)).rejects.toBe(error);
    });

    it('throws 404 when the company is not found', async () => {
      tx.application.create.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(applicationService.create(USER_ID, dto, USER_EDITOR)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws 409 when the vacancy link is already used', async () => {
      tx.application.create.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.unique));

      await expect(applicationService.create(USER_ID, dto, USER_EDITOR)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('passes other errors as they are', async () => {
      const error = new Error('Connection lost');

      tx.application.create.mockRejectedValue(error);

      await expect(applicationService.create(USER_ID, dto, USER_EDITOR)).rejects.toBe(error);
    });
  });

  describe('update', () => {
    it('records who edited the application', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto, TOKEN_EDITOR);

      const { data } = prisma.application.update.mock.calls[0][0];

      expect(data).toMatchObject(TOKEN_EDITOR_DATA);
    });

    it('updates only the application of the user', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR);

      const { where } = prisma.application.update.mock.calls[0][0];

      expect(where).toEqual({ id: APPLICATION_ID, userId: USER_ID });
    });

    it('connects only a company of the user', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR);

      const { data } = prisma.application.update.mock.calls[0][0];

      expect(data.company).toEqual({ connect: { id: COMPANY_ID, userId: USER_ID } });
    });

    it('does not change the owner of the application', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR);

      const { data } = prisma.application.update.mock.calls[0][0];

      expect(data).not.toHaveProperty('user');
      expect(data).not.toHaveProperty('userId');
    });

    it('returns the application in the public form', async () => {
      prisma.application.update.mockResolvedValue(application);

      await expect(
        applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR),
      ).resolves.toEqual(applicationDto);
    });

    it('throws 404 when the application or the company is not found', async () => {
      prisma.application.update.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(
        applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws 409 when the vacancy link is already used', async () => {
      prisma.application.update.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.unique));

      await expect(
        applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('changeStatus', () => {
    const statusChange: ApplicationStatusChangeDto = {
      status: APPLICATION_STATUS_CODES.applied,
      rejectReasonCode: null,
      comment: 'Sent CV',
    };

    const rejection: ApplicationStatusChangeDto = {
      status: APPLICATION_STATUS_CODES.rejected,
      rejectReasonCode: REJECT_REASON_CODES.other,
      comment: 'No fit',
    };

    beforeEach(() => {
      tx.application.findUnique.mockResolvedValue(application);
      tx.application.update.mockResolvedValue({
        ...application,
        status: APPLICATION_STATUS_CODES.applied,
      });
    });

    it('reads the application of the user', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR);

      expect(tx.application.findUnique).toHaveBeenCalledWith({
        where: { id: APPLICATION_ID, userId: USER_ID },
      });
    });

    it('changes the status only if it is still the one that was read', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR);

      const { where, data } = tx.application.update.mock.calls[0][0];

      expect(where).toEqual({
        id: APPLICATION_ID,
        userId: USER_ID,
        status: APPLICATION_STATUS_CODES.found,
      });
      expect(data.status).toBe(APPLICATION_STATUS_CODES.applied);
    });

    it('records who changed the status in the application and in the history', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, TOKEN_EDITOR);

      expect(tx.application.update.mock.calls[0][0].data).toMatchObject(TOKEN_EDITOR_DATA);
      expect(tx.statusHistory.create.mock.calls[0][0].data).toMatchObject(TOKEN_EDITOR_DATA);
    });

    it('writes the change from the read status to the new one into the history', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR);

      expect(tx.statusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId: APPLICATION_ID,
          fromStatus: APPLICATION_STATUS_CODES.found,
          toStatus: APPLICATION_STATUS_CODES.applied,
          comment: 'Sent CV',
          editedBy: EDITOR_TYPE_CODES.user,
          editedByTokenName: null,
        },
      });
    });

    it('writes the event about the new status in the same transaction', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, TOKEN_EDITOR);

      expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.create).toHaveBeenCalledWith({
        data: {
          type: APP_EVENT_TYPE_CODES.applicationStatusChanged,
          payload: {
            userId: USER_ID,
            userEmail: EVENT_USER.email,
            emailNotifications: EVENT_USER.emailNotifications,
            applicationId: APPLICATION_ID,
            position: 'Frontend developer',
            companyName: 'Company',
            editor: TOKEN_EDITOR,
            fromStatus: APPLICATION_STATUS_CODES.found,
            toStatus: APPLICATION_STATUS_CODES.applied,
          },
        },
      });
    });

    it('does all the work inside the transaction', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR);

      expect(prisma.application.findUnique).not.toHaveBeenCalled();
      expect(prisma.application.update).not.toHaveBeenCalled();
    });

    it('saves the reject reason and the comment of a rejected application', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, rejection, USER_EDITOR);

      const { data } = tx.application.update.mock.calls[0][0];

      expect(data.rejectReason).toEqual({ connect: { code: REJECT_REASON_CODES.other } });
      expect(data.rejectComment).toBe('No fit');
    });

    it('clears the reject reason and the comment when the status is not rejected', async () => {
      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR);

      const { data } = tx.application.update.mock.calls[0][0];

      expect(data.rejectReason).toEqual({ disconnect: true });
      expect(data.rejectComment).toBeNull();
    });

    it('returns the application in the public form', async () => {
      await expect(
        applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR),
      ).resolves.toEqual({ ...applicationDto, status: APPLICATION_STATUS_CODES.applied });
    });

    it('throws 400 when the application is rejected without a reason', async () => {
      await expect(
        applicationService.changeStatus(
          USER_ID,
          APPLICATION_ID,
          {
            ...rejection,
            rejectReasonCode: null,
          },
          USER_EDITOR,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws 400 when a reject reason comes with another status', async () => {
      await expect(
        applicationService.changeStatus(
          USER_ID,
          APPLICATION_ID,
          {
            ...statusChange,
            rejectReasonCode: REJECT_REASON_CODES.other,
          },
          USER_EDITOR,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws 404 when the application is not found', async () => {
      tx.application.findUnique.mockResolvedValue(null);

      await expect(
        applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(tx.application.update).not.toHaveBeenCalled();
    });

    it('throws 400 when the application already has this status', async () => {
      tx.application.findUnique.mockResolvedValue({
        ...application,
        status: APPLICATION_STATUS_CODES.applied,
      });

      await expect(
        applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(tx.application.update).not.toHaveBeenCalled();
      expect(tx.statusHistory.create).not.toHaveBeenCalled();
    });

    it('throws 409 when the status was changed after reading', async () => {
      tx.application.update.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(
        applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.statusHistory.create).not.toHaveBeenCalled();
    });

    it('passes other errors as they are', async () => {
      const error = new Error('Connection lost');

      tx.statusHistory.create.mockRejectedValue(error);

      await expect(
        applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR),
      ).rejects.toBe(error);
    });

    it('does not reset the cache when the transaction fails', async () => {
      tx.application.update.mockResolvedValue({
        ...application,
        status: APPLICATION_STATUS_CODES.applied,
      });
      tx.statusHistory.create.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(
        applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(cache.invalidate).not.toHaveBeenCalled();
    });

    it('resets the dashboard cache only after the transaction is complete', async () => {
      const events: string[] = [];

      prisma.$transaction.mockImplementation(
        async (callback: (client: typeof tx) => Promise<unknown>) => {
          const result = await callback(tx);
          events.push('commit');

          return result;
        },
      );
      cache.invalidate.mockImplementation(async () => {
        events.push('invalidate');
      });

      await applicationService.changeStatus(USER_ID, APPLICATION_ID, statusChange, USER_EDITOR);

      expect(events).toEqual(['commit', 'invalidate']);
    });
  });

  describe('remove', () => {
    it('deletes only the application of the user', async () => {
      await applicationService.delete(USER_ID, APPLICATION_ID);

      expect(prisma.application.delete).toHaveBeenCalledWith({
        where: { id: APPLICATION_ID, userId: USER_ID },
      });
    });

    it('throws 404 when the application is not found', async () => {
      prisma.application.delete.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(applicationService.delete(USER_ID, APPLICATION_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('change status', () => {
    it('deletes only the application of the user', async () => {
      await applicationService.delete(USER_ID, APPLICATION_ID);

      expect(prisma.application.delete).toHaveBeenCalledWith({
        where: { id: APPLICATION_ID, userId: USER_ID },
      });
    });

    it('throws 404 when the application is not found', async () => {
      prisma.application.delete.mockRejectedValue(prismaError(PRISMA_ERROR_CODES.notFound));

      await expect(applicationService.delete(USER_ID, APPLICATION_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('dashboard cache', () => {
    const error = new Error('Connection lost');

    it('is reset after an application is created', async () => {
      tx.application.create.mockResolvedValue(application);

      await applicationService.create(USER_ID, dto, USER_EDITOR);

      expect(cache.invalidate).toHaveBeenCalledTimes(1);
      expect(cache.invalidate).toHaveBeenCalledWith(CACHE_CODES.dashboard, USER_ID);
    });

    it('is reset after an application is updated', async () => {
      prisma.application.update.mockResolvedValue(application);

      await applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR);

      expect(cache.invalidate).toHaveBeenCalledTimes(1);
      expect(cache.invalidate).toHaveBeenCalledWith(CACHE_CODES.dashboard, USER_ID);
    });

    it('is reset after an application is deleted', async () => {
      prisma.application.delete.mockResolvedValue(application);

      await applicationService.delete(USER_ID, APPLICATION_ID);

      expect(cache.invalidate).toHaveBeenCalledTimes(1);
      expect(cache.invalidate).toHaveBeenCalledWith(CACHE_CODES.dashboard, USER_ID);
    });

    it('is not reset when nothing was written', async () => {
      prisma.application.update.mockRejectedValue(error);
      prisma.application.delete.mockRejectedValue(error);
      prisma.$transaction.mockRejectedValue(error);

      await expect(applicationService.create(USER_ID, dto, USER_EDITOR)).rejects.toBe(error);
      await expect(
        applicationService.update(USER_ID, APPLICATION_ID, dto, USER_EDITOR),
      ).rejects.toBe(error);
      await expect(applicationService.delete(USER_ID, APPLICATION_ID)).rejects.toBe(error);
      await expect(
        applicationService.changeStatus(
          USER_ID,
          APPLICATION_ID,
          { status: APPLICATION_STATUS_CODES.applied, rejectReasonCode: null, comment: null },
          USER_EDITOR,
        ),
      ).rejects.toBe(error);

      expect(cache.invalidate).not.toHaveBeenCalled();
    });
  });
});
