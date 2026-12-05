import { ConflictException, Controller } from '@nestjs/common';
import { RegisterRequestDto } from '@vacancy-tracker/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { createHash, randomBytes } from 'node:crypto';
import { User } from '../../generated/prisma/client';
import { AuthResult } from './auth.type';
import { REFRESH_TOKEN_LIFETIME_MS } from './auth.const';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'argon2';
import { isUniqueError } from '../../prisma/prisma.utils';

@Controller('auth')
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterRequestDto, userAgent: string | null): Promise<AuthResult> {
    const passwordHash = await hash(dto.password);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email.trim().toLowerCase(),
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          lastLoginAt: new Date(),
        },
      });

      return await this.createTokens(user, userAgent);
    } catch (error) {
      if (isUniqueError(error)) {
        throw new ConflictException('User with this email already exists');
      }

      throw error;
    }
  }

  private async createTokens(user: User, userAgent: string | null): Promise<AuthResult> {
    const accessToken = await this.jwtService.signAsync({ sub: user.id, email: user.email });
    const refreshToken = randomBytes(32).toString('base64url');

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_LIFETIME_MS),
        userAgent,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    };
  }

  private hashRefreshToken(refreshToken: string): string {
    return createHash('sha256').update(refreshToken).digest('hex');
  }
}
