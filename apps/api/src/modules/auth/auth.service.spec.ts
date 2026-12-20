import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from './auth.service';
import { JwtModule } from '@nestjs/jwt';
import { LoginRequestDto, RegisterRequestDto } from '@vacancy-tracker/core';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { PRISMA_ERROR_CODES } from '../../prisma/prisma.const';
import { Prisma, RefreshToken, User } from '../../generated/prisma/client';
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
    user: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    refreshToken: { create: jest.fn(), findUnique: jest.fn(), deleteMany: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'], now: NOW });

    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret', signOptions: { expiresIn: 60 } })],
      providers: [AuthService, { provide: PrismaService, useValue: prisma }],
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
