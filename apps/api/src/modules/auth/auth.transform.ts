import { AuthUserDto } from '@vacancy-tracker/core';
import { User } from '../../generated/prisma/client';

export function toAuthUserDto(user: User): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    emailVerified: user.emailVerifiedAt !== null,
    emailNotifications: user.emailNotifications,
  };
}
