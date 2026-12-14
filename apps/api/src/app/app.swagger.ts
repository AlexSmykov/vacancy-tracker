import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { API_TAG_DESCRIPTIONS, API_TAGS } from '../core/swagger/swagger.const';
import { REFRESH_COOKIE_NAME } from '../modules/auth/auth.const';
import { GLOBAL_PREFIX } from './app.setup';

export const DOCS_PATH = `${GLOBAL_PREFIX}/docs`;
export const DOCS_JSON_PATH = `${DOCS_PATH}/openapi.json`;

const TITLE = 'Vacancy Tracker API';
const DESCRIPTION = [
  'REST API of Vacancy Tracker, a job application tracker.',
  'Press **Authorize** and paste an access token from `POST /api/auth/login` or a personal API token created on the **API tokens** page of the app.',
  'Dates in responses are Unix time in milliseconds.',
].join('\n\n');

export function createApiDocument(app: INestApplication): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setTitle(TITLE)
    .setDescription(DESCRIPTION)
    .setVersion('1.0.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT or API token',
      description: 'Access token of the session or a personal API token',
    })
    .addCookieAuth(REFRESH_COOKIE_NAME, {
      type: 'apiKey',
      in: 'cookie',
      description: 'Set by the server on sign in, the browser sends it by itself',
    });

  Object.entries(API_TAGS).forEach(([key, name]) => {
    builder.addTag(name, API_TAG_DESCRIPTIONS[key as keyof typeof API_TAGS]);
  });

  return SwaggerModule.createDocument(app, builder.build());
}

export function setupSwagger(app: INestApplication): void {
  SwaggerModule.setup(DOCS_PATH, app, () => createApiDocument(app), {
    jsonDocumentUrl: DOCS_JSON_PATH,
    customSiteTitle: TITLE,
    swaggerOptions: { persistAuthorization: true },
  });
}
