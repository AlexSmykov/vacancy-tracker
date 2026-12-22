import { BadRequestException, ConflictException, HttpException, HttpStatus } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ACCOUNT_CODE_LIFETIME_MS, APP_EVENT_TYPE_CODES } from '@vacancy-tracker/core';
import { createHash } from 'node:crypto';
import { User, UserCode, UserCodeType } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ACCOUNT_CODE_MAX_ATTEMPTS } from './account.const';
import { AccountService } from './account.service';

const NOW = new Date('2026-12-19T10:00:00.000Z');
const CODE = '042137';

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const user: User = {
  id: 'user-id',
  email: 'user@example.com',
  passwordHash: 'old-password-hash',
  firstName: 'Alex',
  lastName: 'Doe',
  emailVerifiedAt: null,
  emailNotifications: false,
  lastLoginAt: null,
  createdAt: NOW,
  updatedAt: NOW,
};

const createStoredCode = (overrides: Partial<UserCode> = {}): UserCode => ({
  id: 'code-id',
  userId: user.id,
  type: UserCodeType.emailVerification,
  codeHash: sha256(`user-id:${UserCodeType.emailVerification}:${CODE}`),
  attempts: 0,
  expiresAt: new Date(NOW.getTime() + 1000),
  createdAt: new Date(NOW.getTime() - 5 * 60 * 1000),
  ...overrides,
});

describe('AccountService', () => {
  let accountService: AccountService;

  const tx = {
    user: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    userCode: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    outboxEvent: {
      create: jest.fn(),
    },
  };

  const prisma = {
    $transaction: jest.fn(),
    user: {
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'], now: NOW });

    prisma.$transaction.mockImplementation((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.user.findUniqueOrThrow.mockResolvedValue(user);
    tx.userCode.updateMany.mockResolvedValue({ count: 1 });
    tx.userCode.deleteMany.mockResolvedValue({ count: 1 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [AccountService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    accountService = module.get<AccountService>(AccountService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('issueCode', () => {
    it.each([UserCodeType.emailVerification, UserCodeType.passwordReset])(
      'stores only the hash of the %s code that goes into the event',
      async (type) => {
        await accountService.issueCode(tx as never, user, type);

        const { create } = tx.userCode.upsert.mock.calls[0][0];
        const { code } = tx.outboxEvent.create.mock.calls[0][0].data.payload;

        expect(code).toMatch(/^\d{6}$/);
        expect(create.codeHash).toBe(sha256(`${user.id}:${type}:${code}`));
      },
    );

    it.each([
      [UserCodeType.emailVerification, APP_EVENT_TYPE_CODES.userEmailVerificationRequested],
      [UserCodeType.passwordReset, APP_EVENT_TYPE_CODES.userPasswordResetRequested],
    ])(
      'replaces the previous %s code of the user and gives the attempts back',
      async (type, eventType) => {
        await accountService.issueCode(tx as never, user, type);

        const data = {
          codeHash: expect.any(String),
          attempts: 0,
          expiresAt: new Date(NOW.getTime() + ACCOUNT_CODE_LIFETIME_MS),
          createdAt: NOW,
        };

        expect(tx.userCode.upsert).toHaveBeenCalledWith({
          where: { userId_type: { userId: user.id, type } },
          create: { userId: user.id, type, ...data },
          update: data,
        });
        expect(tx.outboxEvent.create).toHaveBeenCalledWith({
          data: {
            type: eventType,
            payload: { userId: user.id, userEmail: user.email, code: expect.any(String) },
          },
        });
      },
    );

    it('keeps a code for 15 minutes', () => {
      expect(ACCOUNT_CODE_LIFETIME_MS).toBe(15 * 60 * 1000);
    });

    it('fails when the event can not be written', async () => {
      const error = new Error('Connection lost');
      tx.outboxEvent.create.mockRejectedValue(error);

      await expect(
        accountService.issueCode(tx as never, user, UserCodeType.passwordReset),
      ).rejects.toBe(error);
    });
  });

  describe('isCoolingDown', () => {
    const type = UserCodeType.passwordReset;

    it('asks for the code of this user and this type', async () => {
      tx.userCode.findUnique.mockResolvedValue(null);

      await expect(accountService.isCoolingDown(tx as never, user.id, type)).resolves.toBe(false);
      expect(tx.userCode.findUnique).toHaveBeenCalledWith({
        where: { userId_type: { userId: user.id, type } },
      });
    });

    it.each([
      [119, true],
      [120, false],
    ])('for an email sent %i seconds ago answers %s', async (seconds, expected) => {
      tx.userCode.findUnique.mockResolvedValue(
        createStoredCode({ type, createdAt: new Date(NOW.getTime() - seconds * 1000) }),
      );

      await expect(accountService.isCoolingDown(tx as never, user.id, type)).resolves.toBe(
        expected,
      );
    });
  });

  describe('useCode', () => {
    const type = UserCodeType.passwordReset;

    it('spends an attempt of a live code before the code is compared', async () => {
      await accountService.useCode(tx as never, user.id, type, CODE);

      expect(tx.userCode.updateMany).toHaveBeenCalledWith({
        where: {
          userId: user.id,
          type,
          expiresAt: { gt: NOW },
          attempts: { lt: ACCOUNT_CODE_MAX_ATTEMPTS },
        },
        data: { attempts: { increment: 1 } },
      });
      expect(tx.userCode.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
        tx.userCode.deleteMany.mock.invocationCallOrder[0],
      );
    });

    it('gives 5 attempts for a code', () => {
      expect(ACCOUNT_CODE_MAX_ATTEMPTS).toBe(5);
    });

    it('accepts the right code and deletes it', async () => {
      await expect(accountService.useCode(tx as never, user.id, type, CODE)).resolves.toBe(true);
      expect(tx.userCode.deleteMany).toHaveBeenCalledWith({
        where: { userId: user.id, type, codeHash: sha256(`${user.id}:${type}:${CODE}`) },
      });
    });

    it('does not accept the code of another purpose', async () => {
      const otherType = UserCodeType.emailVerification;

      await accountService.useCode(tx as never, user.id, otherType, CODE);

      const { where } = tx.userCode.deleteMany.mock.calls[0][0];

      expect(where.type).toBe(otherType);
      expect(where.codeHash).not.toBe(sha256(`${user.id}:${type}:${CODE}`));
    });

    it('rejects a wrong code, the spent attempt stays', async () => {
      tx.userCode.deleteMany.mockResolvedValue({ count: 0 });

      await expect(accountService.useCode(tx as never, user.id, type, '000000')).resolves.toBe(
        false,
      );
      expect(tx.userCode.updateMany).toHaveBeenCalledTimes(1);
    });

    it('does not compare the code when it is expired, missing or out of attempts', async () => {
      tx.userCode.updateMany.mockResolvedValue({ count: 0 });

      await expect(accountService.useCode(tx as never, user.id, type, CODE)).resolves.toBe(false);
      expect(tx.userCode.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('requestEmailVerification', () => {
    it('sends a new code inside the transaction', async () => {
      tx.userCode.findUnique.mockResolvedValue(null);

      await accountService.requestEmailVerification(user.id);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.user.findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: user.id } });
      expect(tx.userCode.upsert).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.create.mock.calls[0][0].data.type).toBe(
        APP_EVENT_TYPE_CODES.userEmailVerificationRequested,
      );
    });

    it('throws 409 when the email is already confirmed', async () => {
      tx.user.findUniqueOrThrow.mockResolvedValue({ ...user, emailVerifiedAt: NOW });

      await expect(accountService.requestEmailVerification(user.id)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });

    it('throws 429 when the previous code was sent less than 2 minutes ago', async () => {
      tx.userCode.findUnique.mockResolvedValue(
        createStoredCode({ createdAt: new Date(NOW.getTime() - 119 * 1000) }),
      );

      const error = await accountService.requestEmailVerification(user.id).catch((e) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect(error.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      expect(tx.userCode.upsert).not.toHaveBeenCalled();
      expect(tx.outboxEvent.create).not.toHaveBeenCalled();
    });

    it('sends a new code when 2 minutes have passed', async () => {
      tx.userCode.findUnique.mockResolvedValue(
        createStoredCode({ createdAt: new Date(NOW.getTime() - 120 * 1000) }),
      );

      await accountService.requestEmailVerification(user.id);

      expect(tx.userCode.findUnique).toHaveBeenCalledWith({
        where: { userId_type: { userId: user.id, type: UserCodeType.emailVerification } },
      });
      expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('confirmEmailVerification', () => {
    const type = UserCodeType.emailVerification;

    it('confirms the email with the code of the signed in user and returns the user', async () => {
      tx.user.update.mockResolvedValue({ ...user, emailVerifiedAt: NOW });

      const result = await accountService.confirmEmailVerification(user.id, { code: CODE });

      expect(tx.userCode.deleteMany).toHaveBeenCalledWith({
        where: { userId: user.id, type, codeHash: sha256(`${user.id}:${type}:${CODE}`) },
      });
      expect(tx.user.update).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { emailVerifiedAt: NOW },
      });
      expect(result).toMatchObject({ id: user.id, emailVerified: true });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws 400 for a wrong code after the transaction, so the spent attempt is kept', async () => {
      tx.userCode.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        accountService.confirmEmailVerification(user.id, { code: '000000' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(prisma.$transaction.mock.results[0].value).resolves.toBeNull();
      expect(tx.userCode.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.user.update).not.toHaveBeenCalled();
    });

    it('throws 400 when the code is expired, missing or out of attempts', async () => {
      tx.userCode.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        accountService.confirmEmailVerification(user.id, { code: CODE }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.userCode.deleteMany).not.toHaveBeenCalled();
      expect(tx.user.update).not.toHaveBeenCalled();
    });

    it('throws 409 and spends no attempt when the email is already confirmed', async () => {
      tx.user.findUniqueOrThrow.mockResolvedValue({ ...user, emailVerifiedAt: NOW });

      await expect(
        accountService.confirmEmailVerification(user.id, { code: CODE }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(tx.userCode.updateMany).not.toHaveBeenCalled();
      expect(tx.user.update).not.toHaveBeenCalled();
    });
  });

  describe('updateProfile', () => {
    it('saves the name and returns the user without the password hash', async () => {
      prisma.user.update.mockResolvedValue({ ...user, firstName: 'Sam', lastName: 'Roe' });

      const result = await accountService.updateProfile(user.id, {
        firstName: 'Sam',
        lastName: 'Roe',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { firstName: 'Sam', lastName: 'Roe' },
      });
      expect(result).toEqual({
        id: user.id,
        email: user.email,
        firstName: 'Sam',
        lastName: 'Roe',
        emailVerified: false,
        emailNotifications: false,
      });
    });
  });

  describe('updateNotifications', () => {
    it('turns notifications on only for a confirmed email', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      prisma.user.findUniqueOrThrow.mockResolvedValue({
        ...user,
        emailVerifiedAt: NOW,
        emailNotifications: true,
      });

      const result = await accountService.updateNotifications(user.id, {
        emailNotifications: true,
      });

      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: user.id, emailVerifiedAt: { not: null } },
        data: { emailNotifications: true },
      });
      expect(result).toMatchObject({ emailVerified: true, emailNotifications: true });
    });

    it('throws 409 when the email is not confirmed', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        accountService.updateNotifications(user.id, { emailNotifications: true }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('turns notifications off without asking about the email', async () => {
      prisma.user.findUniqueOrThrow.mockResolvedValue(user);

      const result = await accountService.updateNotifications(user.id, {
        emailNotifications: false,
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { emailNotifications: false },
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(result.emailNotifications).toBe(false);
    });
  });
});
