import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import {
  LoginRequestDto,
  PasswordChangeRequestDto,
  PasswordResetConfirmRequestDto,
  PasswordResetRequestDto,
  RegisterRequestDto,
} from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { randomBytes } from 'node:crypto';
import { User, UserCodeType } from '../../generated/prisma/client';
import { REFRESH_TOKEN_LIFETIME_MS } from './auth.const';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from 'argon2';
import { toHttpError } from '../../prisma/prisma.utils';
import { AuthResult } from './auth.type';
import { hashToken } from '../../core/hash/hash.utils';
import { AccountService } from '../account/account.service';
import { ACCOUNT_CODE_INVALID_TEXT } from '../account/account.const';
import { toAuthUserDto } from './auth.transform';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly accountService: AccountService,
  ) {}

  async register(dto: RegisterRequestDto, userAgent: string | null): Promise<AuthResult> {
    const passwordHash = await hash(dto.password);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          lastLoginAt: new Date(),
        },
      });

      return await this.createTokens(user, userAgent);
    } catch (error) {
      throw toHttpError(error, { unique: 'User with this email already exists' });
    }
  }

  async login(dto: LoginRequestDto, userAgent: string | null): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !(await verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.createTokens(user, userAgent);
  }

  async refresh(refreshToken: string | null, userAgent: string | null): Promise<AuthResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token is invalid');
    }

    const { count } = await this.prisma.refreshToken.deleteMany({
      where: { id: storedToken.id },
    });

    if (count === 0 || storedToken.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token is invalid');
    }

    return this.createTokens(storedToken.user, userAgent);
  }

  async logout(refreshToken: string | null): Promise<void> {
    if (!refreshToken) {
      return;
    }

    await this.prisma.refreshToken.deleteMany({
      where: { tokenHash: hashToken(refreshToken) },
    });

    return;
  }

  async requestPasswordReset(dto: PasswordResetRequestDto): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { email: dto.email } });
      const type = UserCodeType.passwordReset;

      if (!user || (await this.accountService.isCoolingDown(tx, user.id, type))) {
        return;
      }

      await this.accountService.issueCode(tx, user, type);
    });
  }

  async confirmPasswordReset(dto: PasswordResetConfirmRequestDto): Promise<void> {
    const passwordHash = await hash(dto.password);

    const isChanged = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { email: dto.email } });

      const type = UserCodeType.passwordReset;

      if (!user || !(await this.accountService.useCode(tx, user.id, type, dto.code))) {
        return false;
      }

      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
      });
      await tx.userCode.deleteMany({ where: { userId: user.id } });
      await tx.refreshToken.deleteMany({ where: { userId: user.id } });

      return true;
    });

    if (!isChanged) {
      throw new BadRequestException(ACCOUNT_CODE_INVALID_TEXT);
    }
  }

  async changePassword(
    userId: string,
    dto: PasswordChangeRequestDto,
    refreshToken: string | null,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });

    if (!(await verify(user.passwordHash, dto.currentPassword))) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await hash(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.deleteMany({
        where: refreshToken ? { userId, NOT: { tokenHash: hashToken(refreshToken) } } : { userId },
      });
      await tx.userCode.deleteMany({ where: { userId, type: UserCodeType.passwordReset } });
    });
  }

  private async createTokens(user: User, userAgent: string | null): Promise<AuthResult> {
    const accessToken = await this.jwtService.signAsync({ sub: user.id, email: user.email });
    const refreshToken = randomBytes(32).toString('base64url');

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_LIFETIME_MS),
        userAgent,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: toAuthUserDto(user),
    };
  }
}
