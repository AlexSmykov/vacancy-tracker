import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'apps/api/prisma',
  migrations: {
    path: 'apps/api/prisma/migrations',
    seed: 'ts-node -P apps/api/tsconfig.app.json apps/api/prisma/seeds/initial-data.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
