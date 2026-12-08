import { Prisma } from '../../generated/prisma/client';

export const APPLICATION_INCLUDE = {
  company: true,
  source: true,
} satisfies Prisma.ApplicationInclude;
