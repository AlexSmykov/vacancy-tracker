import { ConflictException, Injectable } from '@nestjs/common';
import {
  ACCOUNT_CODE_LIFETIME_MS,
  AuthUserDto,
  NotificationSettingsRequestDto,
  ProfileRequestDto,
  UserEvent,
} from '@vacancy-tracker/core';
import { Prisma, User, UserCodeType } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { toAuthUserDto } from '../auth/auth.transform';
import {
  ACCOUNT_CODE_EVENT_TYPES,
  ACCOUNT_CODE_MAX_ATTEMPTS,
  ACCOUNT_EMAIL_NOT_VERIFIED_TEXT,
  ACCOUNT_MAIL_COOLDOWN_MS,
} from './account.const';
import { createAccountCode, hashAccountCode } from './account.utils';

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async issueCode(
    tx: Prisma.TransactionClient,
    user: Pick<User, 'id' | 'email'>,
    type: UserCodeType,
  ): Promise<void> {
    const code = createAccountCode();
    const now = Date.now();
    const event: UserEvent = {
      type: ACCOUNT_CODE_EVENT_TYPES[type],
      payload: { userId: user.id, userEmail: user.email, code },
    };
    const data = {
      codeHash: hashAccountCode(user.id, type, code),
      attempts: 0,
      expiresAt: new Date(now + ACCOUNT_CODE_LIFETIME_MS),
      createdAt: new Date(now),
    };

    await tx.userCode.upsert({
      where: { userId_type: { userId: user.id, type } },
      create: { userId: user.id, type, ...data },
      update: data,
    });
    await tx.outboxEvent.create({ data: event });
  }

  async isCoolingDown(
    tx: Prisma.TransactionClient,
    userId: string,
    type: UserCodeType,
  ): Promise<boolean> {
    const code = await tx.userCode.findUnique({ where: { userId_type: { userId, type } } });

    return code !== null && code.createdAt.getTime() > Date.now() - ACCOUNT_MAIL_COOLDOWN_MS;
  }

  async useCode(
    tx: Prisma.TransactionClient,
    userId: string,
    type: UserCodeType,
    code: string,
  ): Promise<boolean> {
    const attempt = await tx.userCode.updateMany({
      where: {
        userId,
        type,
        expiresAt: { gt: new Date() },
        attempts: { lt: ACCOUNT_CODE_MAX_ATTEMPTS },
      },
      data: { attempts: { increment: 1 } },
    });

    if (attempt.count === 0) {
      return false;
    }

    const used = await tx.userCode.deleteMany({
      where: { userId, type, codeHash: hashAccountCode(userId, type, code) },
    });

    return used.count === 1;
  }

  async updateProfile(userId: string, dto: ProfileRequestDto): Promise<AuthUserDto> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { firstName: dto.firstName, lastName: dto.lastName },
    });

    return toAuthUserDto(user);
  }

  async updateNotifications(
    userId: string,
    dto: NotificationSettingsRequestDto,
  ): Promise<AuthUserDto> {
    if (dto.emailNotifications) {
      const { count } = await this.prisma.user.updateMany({
        where: { id: userId, emailVerifiedAt: { not: null } },
        data: { emailNotifications: true },
      });

      if (count === 0) {
        throw new ConflictException(ACCOUNT_EMAIL_NOT_VERIFIED_TEXT);
      }
    } else {
      await this.prisma.user.update({ where: { id: userId }, data: { emailNotifications: false } });
    }

    return toAuthUserDto(await this.prisma.user.findUniqueOrThrow({ where: { id: userId } }));
  }
}
