import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { User } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountService } from './account.service';

const NOW = new Date('2026-12-19T10:00:00.000Z');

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

describe('AccountService', () => {
  let accountService: AccountService;

  const prisma = {
    user: {
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'], now: NOW });

    const module: TestingModule = await Test.createTestingModule({
      providers: [AccountService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    accountService = module.get<AccountService>(AccountService);
  });

  afterEach(() => {
    jest.useRealTimers();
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
