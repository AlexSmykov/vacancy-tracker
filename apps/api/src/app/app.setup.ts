import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

export const GLOBAL_PREFIX = 'api';

const TRUSTED_PROXY_COUNT = 1;

export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().set('trust proxy', TRUSTED_PROXY_COUNT);
  app.use(cookieParser());
}
