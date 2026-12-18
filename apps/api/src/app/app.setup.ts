import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

export const GLOBAL_PREFIX = 'api';

export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.enableShutdownHooks();
  app.use(cookieParser());
}
