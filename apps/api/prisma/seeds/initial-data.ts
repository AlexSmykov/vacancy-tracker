import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { REJECT_REASON_NAMES, SOURCE_NAMES } from '../../../../libs/core/src';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main(): Promise<void> {
  for (const [code, name] of Object.entries(SOURCE_NAMES)) {
    await prisma.source.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });
  }

  for (const [code, name] of Object.entries(REJECT_REASON_NAMES)) {
    await prisma.rejectReason.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
