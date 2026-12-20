import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from './auth.service';
import { JwtModule } from '@nestjs/jwt';
import { LoginRequestDto, RegisterRequestDto } from '@vacancy-tracker/core';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { AccountService } from '../account/account.service';
import { PRISMA_ERROR_CODES } from '../../prisma/prisma.const';
import { Prisma, RefreshToken, User, UserCodeType } from '../../generated/prisma/client';
import { REFRESH_TOKEN_LIFETIME_MS } from './auth.const';
import { hash, verify } from 'argon2';
import { createHash } from 'node:crypto';

const LOGIN_ERROR = 'Invalid email or password';
const NOW = new Date('2026-12-07T10:00:00.000Z');
const REFRESH_TOKEN = 'refresh-token';

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const user: User = {
  id: 'id',
  email: 'awd@awd.awd',
  passwordHash: 'passwordHash',
  firstName: 'firstName',
  lastName: 'lastName',
  emailVerifiedAt: null,
  emailNotifications: false,
  lastLoginAt: null,
  createdAt: NOW,
  updatedAt: NOW,
};

describe('AuthService', () => {
  let authService: AuthService;

  const prisma = {
    $transaction: jest.fn(),
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: { create: jest.fn(), findUnique: jest.fn(), deleteMany: jest.fn() },
    userCode: { deleteMany: jest.fn() },
  };

  const accountService = {
    issueCode: jest.fn(),
    isCoolingDown: jest.fn(),
    useCode: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'], now: NOW });
    prisma.$transaction.mockImplementation((callback: (client: typeof prisma) => unknown) =>
      callback(prisma),
    );

    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret', signOptions: { expiresIn: 60 } })],
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: AccountService, useValue: accountService },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('logout', () => {
    it('does nothing when there is no token', async () => {
      await authService.logout(null);

      expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });

    it('deletes the token by its hash', async () => {
      await authService.logout(REFRESH_TOKEN);

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { tokenHash: sha256(REFRESH_TOKEN) },
      });
    });
  });

  describe('register', () => {
    const dto: RegisterRequestDto = {
      firstName: 'firstName',
      lastName: 'lastName',
      email: 'awd@awd.awd',
      password: 'password',
    };

    it('stores a password hash instead of the password', async () => {
      prisma.user.create.mockResolvedValue(user);

      await authService.register(dto, null);

      const { data } = prisma.user.create.mock.calls[0][0];

      expect(data).not.toHaveProperty('password');
      expect(data.passwordHash).not.toBe(dto.password);
      await expect(verify(data.passwordHash, dto.password)).resolves.toBe(true);
    });

    it('returns the user without the password hash and stores the refresh token as a hash', async () => {
      prisma.user.create.mockResolvedValue(user);

      const result = await authService.register(dto, 'jest');

      expect(result.user).toEqual({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        emailVerified: false,
        emailNotifications: false,
      });
      expect(prisma.refreshToken.create).toHaveBeenCalledWith({
        data: {
          userId: user.id,
          tokenHash: sha256(result.refreshToken),
          expiresAt: new Date(NOW.getTime() + REFRESH_TOKEN_LIFETIME_MS),
          userAgent: 'jest',
        },
      });
    });

    it('sends no email until the user asks for the confirmation code', async () => {
      prisma.user.create.mockResolvedValue(user);

      await authService.register(dto, null);

      expect(accountService.issueCode).not.toHaveBeenCalled();
    });

    it('throws 409 when the email is already taken', async () => {
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: PRISMA_ERROR_CODES.unique,
          clientVersion: 'test',
        }),
      );

      await expect(authService.register(dto, null)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('requestPasswordReset', () => {
    const dto = { email: user.email };

    it('sends the code to an existing user in one transaction', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      accountService.isCoolingDown.mockResolvedValue(false);

      await authService.requestPasswordReset(dto);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: user.email } });
      expect(accountService.isCoolingDown).toHaveBeenCalledWith(
        prisma,
        user.id,
        UserCodeType.passwordReset,
      );
      expect(accountService.issueCode).toHaveBeenCalledWith(
        prisma,
        user,
        UserCodeType.passwordReset,
      );
    });

    it('answers the same way and writes nothing when there is no such user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.requestPasswordReset(dto)).resolves.toBeUndefined();
      expect(accountService.issueCode).not.toHaveBeenCalled();
    });

    it('answers the same way and writes nothing when the previous code is fresh', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      accountService.isCoolingDown.mockResolvedValue(true);

      await expect(authService.requestPasswordReset(dto)).resolves.toBeUndefined();
      expect(accountService.issueCode).not.toHaveBeenCalled();
    });
  });

  describe('confirmPasswordReset', () => {
    const dto = { email: user.email, code: '042137', password: 'new-password' };

    beforeEach(() => {
      prisma.user.findUnique.mockResolvedValue(user);
      accountService.useCode.mockResolvedValue(true);
    });

    it('checks the code of the user with this email', async () => {
      await authService.confirmPasswordReset(dto);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: user.email } });
      expect(accountService.useCode).toHaveBeenCalledWith(
        prisma,
        user.id,
        UserCodeType.passwordReset,
        dto.code,
      );
    });

    it('stores the hash of the new password', async () => {
      await authService.confirmPasswordReset(dto);

      const { where, data } = prisma.user.update.mock.calls[0][0];

      expect(where).toEqual({ id: user.id });
      expect(data.passwordHash).not.toBe(dto.password);
      await expect(verify(data.passwordHash, dto.password)).resolves.toBe(true);
    });

    it('confirms the email, the code proves the user owns it', async () => {
      await authService.confirmPasswordReset(dto);

      expect(prisma.user.update.mock.calls[0][0].data.emailVerifiedAt).toEqual(NOW);
    });

    it('keeps the date of an earlier confirmation', async () => {
      const verifiedAt = new Date('2026-12-01T00:00:00.000Z');
      prisma.user.findUnique.mockResolvedValue({ ...user, emailVerifiedAt: verifiedAt });

      await authService.confirmPasswordReset(dto);

      expect(prisma.user.update.mock.calls[0][0].data.emailVerifiedAt).toBe(verifiedAt);
    });

    it('closes every session and drops other codes of the user', async () => {
      await authService.confirmPasswordReset(dto);

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { userId: user.id } });
      expect(prisma.userCode.deleteMany).toHaveBeenCalledWith({ where: { userId: user.id } });
    });

    it('throws 400 after the transaction when the code is rejected, the attempt is kept', async () => {
      accountService.useCode.mockResolvedValue(false);
      prisma.$transaction.mockImplementation(
        async (callback: (client: typeof prisma) => unknown) => {
          const result = await callback(prisma);

          expect(result).toBe(false);

          return result;
        },
      );

      await expect(authService.confirmPasswordReset(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });

    it('answers an unknown email the same way as a wrong code', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const unknownEmail = await authService.confirmPasswordReset(dto).catch((error) => error);

      prisma.user.findUnique.mockResolvedValue(user);
      accountService.useCode.mockResolvedValue(false);

      const wrongCode = await authService.confirmPasswordReset(dto).catch((error) => error);

      expect(unknownEmail).toBeInstanceOf(BadRequestException);
      expect(unknownEmail.getResponse()).toEqual(wrongCode.getResponse());
      expect(accountService.useCode).toHaveBeenCalledTimes(1);
    });
  });

  describe('changePassword', () => {
    const dto = { currentPassword: 'old-password', newPassword: 'new-password' };

    beforeEach(async () => {
      prisma.user.findUniqueOrThrow.mockResolvedValue({
        ...user,
        passwordHash: await hash(dto.currentPassword),
      });
    });

    it('stores the hash of the new password', async () => {
      await authService.changePassword(user.id, dto, REFRESH_TOKEN);

      const { where, data } = prisma.user.update.mock.calls[0][0];

      expect(where).toEqual({ id: user.id });
      await expect(verify(data.passwordHash, dto.newPassword)).resolves.toBe(true);
    });

    it('closes every session except the current one', async () => {
      await authService.changePassword(user.id, dto, REFRESH_TOKEN);

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: user.id, NOT: { tokenHash: sha256(REFRESH_TOKEN) } },
      });
    });

    it('closes every session when the current one is unknown', async () => {
      await authService.changePassword(user.id, dto, null);

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { userId: user.id } });
    });

    it('drops the password reset code that was sent before', async () => {
      await authService.changePassword(user.id, dto, REFRESH_TOKEN);

      expect(prisma.userCode.deleteMany).toHaveBeenCalledWith({
        where: { userId: user.id, type: UserCodeType.passwordReset },
      });
    });

    it('throws 400 and changes nothing when the current password is wrong', async () => {
      await expect(
        authService.changePassword(user.id, { ...dto, currentPassword: 'wrong' }, REFRESH_TOKEN),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    const createStoredToken = (
      overrides: Partial<RefreshToken> = {},
    ): RefreshToken & { user: User } => ({
      id: 'token-id',
      userId: user.id,
      tokenHash: sha256(REFRESH_TOKEN),
      expiresAt: new Date(NOW.getTime() + REFRESH_TOKEN_LIFETIME_MS),
      createdAt: NOW,
      userAgent: null,
      user,
      ...overrides,
    });

    it('throws 401 when there is no token', async () => {
      await expect(authService.refresh(null, null)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.refreshToken.findUnique).not.toHaveBeenCalled();
    });

    it('throws 401 when the token is unknown', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(authService.refresh(REFRESH_TOKEN, null)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });

    it('deletes an expired token and throws 401', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(createStoredToken({ expiresAt: NOW }));
      prisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      await expect(authService.refresh(REFRESH_TOKEN, null)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledTimes(1);
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('throws 401 when another request has already used the token', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(createStoredToken());
      prisma.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      await expect(authService.refresh(REFRESH_TOKEN, null)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('replaces the token with a new one', async () => {
      const storedToken = createStoredToken();

      prisma.refreshToken.findUnique.mockResolvedValue(storedToken);
      prisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      const result = await authService.refresh(REFRESH_TOKEN, null);

      expect(prisma.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: sha256(REFRESH_TOKEN) },
        include: { user: true },
      });
      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { id: storedToken.id },
      });
      expect(result.refreshToken).not.toBe(REFRESH_TOKEN);
      expect(prisma.refreshToken.create.mock.calls[0][0].data.tokenHash).toBe(
        sha256(result.refreshToken),
      );
    });
  });

  describe('login', () => {
    const dto: LoginRequestDto = {
      email: 'awd@awd.awd',
      password: 'password',
    };

    let registeredUser: User;

    beforeAll(async () => {
      registeredUser = { ...user, passwordHash: await hash(dto.password) };
    });

    it('with wrong password', async () => {
      prisma.user.findUnique.mockResolvedValue(registeredUser);

      await expect(
        authService.login(
          {
            email: dto.email,
            password: 'wrong-password',
          },
          null,
        ),
      ).rejects.toThrow(LOGIN_ERROR);
    });

    it('with wrong email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.login(
          {
            email: 'unknown.email@gmail.com',
            password: 'password',
          },
          null,
        ),
      ).rejects.toThrow(LOGIN_ERROR);
    });

    it('user correctly', async () => {
      prisma.user.findUnique.mockResolvedValue(registeredUser);
      const result = await authService.login(dto, null);

      expect(result.user).toEqual({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        emailVerified: false,
        emailNotifications: false,
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { lastLoginAt: NOW },
      });

      expect(prisma.refreshToken.create).toHaveBeenCalledWith({
        data: {
          userId: user.id,
          tokenHash: sha256(result.refreshToken),
          expiresAt: new Date(NOW.getTime() + REFRESH_TOKEN_LIFETIME_MS),
          userAgent: null,
        },
      });
    });
  });
});
