import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const sources = [
  { code: 'headHunter', name: 'hh.ru' },
  { code: 'linkedin', name: 'LinkedIn' },
  { code: 'telegram', name: 'Telegram' },
  { code: 'referral', name: 'Рекомендация' },
  { code: 'hireHi', name: 'HireHi' },
  { code: 'jobTogether', name: 'JobTogether' },
  { code: 'companySite', name: 'Сайт компании' },
  { code: 'other', name: 'Другое' },
];

const rejectReasons = [
  { code: 'no_response', name: 'Нет ответа' },
  { code: 'rejected_by_company', name: 'Отказ компании' },
  { code: 'rejected_by_me', name: 'Отказался сам' },
  { code: 'other', name: 'Другое' },
];

async function main(): Promise<void> {
  for (const source of sources) {
    await prisma.source.upsert({
      where: { code: source.code },
      update: { name: source.name },
      create: source,
    });
  }

  for (const rejectReason of rejectReasons) {
    await prisma.rejectReason.upsert({
      where: { code: rejectReason.code },
      update: { name: rejectReason.name },
      create: rejectReason,
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
