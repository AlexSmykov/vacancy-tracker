import { Prisma } from '../../generated/prisma/client';

export const APPLICATION_INCLUDE = {
  company: true,
  source: true,
  rejectReason: true,
} satisfies Prisma.ApplicationInclude;

export const EVENT_USER_SELECT = {
  email: true,
  emailNotifications: true,
} as const;
