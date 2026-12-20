import { ConflictException, Injectable } from '@nestjs/common';
import {
  AuthUserDto,
  NotificationSettingsRequestDto,
  ProfileRequestDto,
} from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { toAuthUserDto } from '../auth/auth.transform';
import { ACCOUNT_EMAIL_NOT_VERIFIED_TEXT } from './account.const';

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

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
