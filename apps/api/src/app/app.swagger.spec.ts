import { HttpStatus, INestApplication } from '@nestjs/common';
import { OpenAPIObject } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ApiTokenFirstDto,
  APPLICATION_STATUS_CODES,
  ApplicationFullDto,
  AuthSessionDto,
  DashboardDto,
  EDITOR_TYPE_CODES,
  NAME_MAX_LENGTH,
  PageDto,
  REJECT_REASON_CODES,
  SOURCE_CODES,
  TEXT_MAX_LENGTH,
} from '@vacancy-tracker/core';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { OutboxService } from '../outbox/outbox.service';
import { RedisService } from '../redis/redis.service';
import { AppModule } from './app.module';
import { GLOBAL_PREFIX, setupApp } from './app.setup';
import { DOCS_JSON_PATH, DOCS_PATH, setupSwagger } from './app.swagger';

type Schema = {
  $ref?: string;
  type?: string;
  format?: string;
  enum?: string[];
  nullable?: boolean;
  minLength?: number;
  maxLength?: number;
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  allOf?: Schema[];
};

type Operation = {
  parameters?: { name: string; in: string }[];
  security?: Record<string, string[]>[];
  responses: Record<string, { content?: Record<string, { schema: Schema }> }>;
  requestBody?: { content: Record<string, { schema: Schema }> };
};

const JSON_TYPE = 'application/json';
const SCHEMA_PREFIX = '#/components/schemas/';
const BEARER = [{ bearer: [] }];
const COOKIE = [{ cookie: [] }];

const ROUTES: Record<string, string[]> = {
  '/health': ['get'],
  '/auth/register': ['post'],
  '/auth/login': ['post'],
  '/auth/refresh': ['post'],
  '/auth/logout': ['post'],
  '/auth/password-reset/request': ['post'],
  '/auth/password-reset/confirm': ['post'],
  '/auth/password': ['put'],
  '/account/email-verification/request': ['post'],
  '/account/email-verification/confirm': ['post'],
  '/account/profile': ['put'],
  '/account/notifications': ['put'],
  '/application/search': ['post'],
  '/application': ['post'],
  '/application/{id}': ['delete', 'get', 'put'],
  '/application/{id}/status-change': ['put'],
  '/company/search': ['post'],
  '/company': ['post'],
  '/dashboard/search': ['post'],
  '/api-token': ['post'],
  '/api-token/list': ['get'],
  '/api-token/{id}': ['delete'],
};

const PUBLIC_ROUTES = [
  '/health',
  '/auth/register',
  '/auth/login',
  '/auth/password-reset/request',
  '/auth/password-reset/confirm',
];
const COOKIE_ROUTES = ['/auth/refresh', '/auth/logout'];

const editor = { type: EDITOR_TYPE_CODES.user, tokenName: null };

const application: ApplicationFullDto = {
  id: 'application-id',
  position: 'Frontend developer',
  status: APPLICATION_STATUS_CODES.found,
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: null,
  company: { id: 'company-id', name: 'Acme', logoUrl: null },
  sourceCode: SOURCE_CODES.telegram,
  createdAt: 0,
  updatedAt: 0,
  editedBy: editor,
  rejectReasonCode: null,
  rejectComment: null,
  statusHistory: [
    { status: APPLICATION_STATUS_CODES.found, editedAt: 0, editedBy: editor, comment: null },
  ],
};

const session: AuthSessionDto = {
  accessToken: 'access-token',
  user: {
    id: 'user-id',
    email: 'alex@example.com',
    firstName: null,
    lastName: null,
    emailVerified: false,
    emailNotifications: false,
  },
};

const apiToken: ApiTokenFirstDto = {
  id: 'token-id',
  name: 'Claude',
  lastUsedAt: null,
  createdAt: 0,
  token: 'vt_token',
};

const page: Omit<PageDto<unknown>, 'items'> = { total: 0, page: 1, pageSize: 20 };

const dashboard: DashboardDto = {
  total: 1,
  statuses: [{ status: APPLICATION_STATUS_CODES.found, count: 1 }],
  funnel: { applied: 0, interview: 0, offer: 0 },
  sources: [{ sourceCode: SOURCE_CODES.telegram, total: 1, applied: 0, interview: 0 }],
  rejectReasons: [{ rejectReasonCode: REJECT_REASON_CODES.noResponse, count: 1 }],
  activity: [{ date: 0, found: 1, applied: 0 }],
  waiting: [
    { id: 'application-id', position: 'Frontend developer', companyName: 'Acme', appliedAt: 0 },
  ],
  waitingTotal: 1,
};

describe('Swagger', () => {
  let app: INestApplication;
  let document: OpenAPIObject;

  function getOperation(path: string, method: string): Operation {
    const item = document.paths[`/${GLOBAL_PREFIX}${path}`] as Record<string, Operation>;

    return item[method];
  }

  function getSchema(name: string): Schema {
    return document.components?.schemas?.[name] as Schema;
  }

  function getResponseSchema(path: string, method: string, status: HttpStatus): Schema {
    return getOperation(path, method).responses[status].content?.[JSON_TYPE].schema ?? {};
  }

  function getFields(name: string): string[] {
    return Object.keys(getSchema(name).properties ?? {}).sort();
  }

  function toFields(value: object): string[] {
    return Object.keys(value).sort();
  }

  function toRef(name: string): Schema {
    return { $ref: SCHEMA_PREFIX + name };
  }

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(RedisService)
      .useValue({})
      .overrideProvider(KafkaService)
      .useValue({})
      .overrideProvider(OutboxService)
      .useValue({})
      .compile();

    app = module.createNestApplication({ logger: false });
    setupApp(app);
    setupSwagger(app);
    await app.init();

    const response = await request(app.getHttpServer())
      .get(`/${DOCS_JSON_PATH}`)
      .expect(HttpStatus.OK);

    document = response.body as OpenAPIObject;
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the page with the documentation', async () => {
    const response = await request(app.getHttpServer()).get(`/${DOCS_PATH}`).expect(HttpStatus.OK);

    expect(response.type).toBe('text/html');
    expect(response.text).toContain('Vacancy Tracker API');
  });

  it('describes every route of the API and nothing else', () => {
    const described = Object.fromEntries(
      Object.entries(document.paths).map(([path, item]) => [path, Object.keys(item).sort()]),
    );

    const expected = Object.fromEntries(
      Object.entries(ROUTES).map(([path, methods]) => [`/${GLOBAL_PREFIX}${path}`, methods]),
    );

    expect(described).toEqual(expected);
  });

  it('lists the sections in the order a newcomer needs them', () => {
    expect(document.tags?.map((tag) => tag.name)).toEqual([
      'Auth',
      'Account',
      'Application',
      'Company',
      'Dashboard',
      'API token',
      'Health',
    ]);
  });

  it('gives every route a summary and a tag', () => {
    Object.values(document.paths)
      .flatMap((item) => Object.values(item))
      .forEach((operation) => {
        expect(operation.summary).toBeTruthy();
        expect(operation.tags).toHaveLength(1);
      });
  });

  it('asks for a token everywhere except the public routes', () => {
    Object.entries(ROUTES).forEach(([path, methods]) => {
      methods.forEach((method) => {
        const { security, responses } = getOperation(path, method);

        if (PUBLIC_ROUTES.includes(path)) {
          expect(security).toBeUndefined();
        } else if (COOKIE_ROUTES.includes(path)) {
          expect(security).toEqual(COOKIE);
        } else {
          expect(security).toEqual(BEARER);
          expect(responses[HttpStatus.UNAUTHORIZED]).toBeDefined();
        }
      });
    });
  });

  it('warns that API tokens are managed only from a session', () => {
    expect(getOperation('/api-token', 'post').responses[HttpStatus.FORBIDDEN]).toBeDefined();
    expect(getOperation('/api-token/list', 'get').responses[HttpStatus.FORBIDDEN]).toBeDefined();
    expect(getOperation('/api-token/{id}', 'delete').responses[HttpStatus.FORBIDDEN]).toBeDefined();

    expect(getOperation('/application', 'post').responses[HttpStatus.FORBIDDEN]).toBeUndefined();
  });

  it('warns that the account is managed only from a session', () => {
    [
      ['/auth/password', 'put'],
      ['/account/email-verification/request', 'post'],
      ['/account/email-verification/confirm', 'post'],
      ['/account/profile', 'put'],
      ['/account/notifications', 'put'],
    ].forEach(([path, method]) => {
      expect(getOperation(path, method).responses[HttpStatus.FORBIDDEN]).toBeDefined();
    });
  });

  it('describes the user with the state of the email', () => {
    expect(getSchema('AuthUserResponseDto').required).toEqual(
      expect.arrayContaining(['emailVerified', 'emailNotifications']),
    );
  });

  it('does not ask for headers the browser sets by itself', () => {
    ['register', 'login', 'refresh', 'logout'].forEach((route) => {
      expect(getOperation(`/auth/${route}`, 'post').parameters).toEqual([]);
    });
  });

  it('describes the page number and the page size as integers', () => {
    const pagination = getSchema('PaginationValidatedDto');

    expect(pagination.properties?.page.type).toBe('integer');
    expect(pagination.properties?.pageSize.type).toBe('integer');
    expect(pagination.required).toBeUndefined();
  });

  it('describes responses with the same fields as the shared types', () => {
    const { statusHistory, ...summary } = application;
    const { token, ...savedToken } = apiToken;

    expect(getFields('ApplicationResponseDto')).toEqual(toFields(summary));
    expect(getFields('ApplicationFullResponseDto')).toEqual(toFields(application));
    expect(getFields('ApplicationStatusResponseDto')).toEqual(toFields(statusHistory[0]));
    expect(getFields('CompanyResponseDto')).toEqual(toFields(application.company));
    expect(getFields('EditorResponseDto')).toEqual(toFields(editor));
    expect(getFields('AuthResponseDto')).toEqual(toFields(session));
    expect(getFields('AuthUserResponseDto')).toEqual(toFields(session.user));
    expect(getFields('ApiTokenResponseDto')).toEqual(toFields(savedToken));
    expect(getFields('ApiTokenFirstResponseDto')).toEqual(toFields(apiToken));
    expect(getFields('PageResponseDto')).toEqual(toFields(page));
    expect(token).toBeDefined();
  });

  it('describes the dashboard with the same fields as the shared types', () => {
    expect(getFields('DashboardResponseDto')).toEqual(toFields(dashboard));
    expect(getFields('DashboardStatusResponseDto')).toEqual(toFields(dashboard.statuses[0]));
    expect(getFields('DashboardFunnelResponseDto')).toEqual(toFields(dashboard.funnel));
    expect(getFields('DashboardSourceResponseDto')).toEqual(toFields(dashboard.sources[0]));
    expect(getFields('DashboardRejectReasonResponseDto')).toEqual(
      toFields(dashboard.rejectReasons[0]),
    );
    expect(getFields('DashboardActivityResponseDto')).toEqual(toFields(dashboard.activity[0]));
    expect(getFields('DashboardWaitingResponseDto')).toEqual(toFields(dashboard.waiting[0]));

    expect(getResponseSchema('/dashboard/search', 'post', HttpStatus.OK)).toEqual(
      toRef('DashboardResponseDto'),
    );
    expect(getSchema('DashboardResponseDto').properties?.total.type).toBe('integer');
    expect(getSchema('DashboardResponseDto').properties?.activity).toEqual({
      type: 'array',
      description: expect.any(String),
      items: toRef('DashboardActivityResponseDto'),
    });
  });

  it('marks every field of a response as required and nullable ones as nullable', () => {
    const schema = getSchema('ApplicationResponseDto');

    expect(schema.required?.sort()).toEqual(getFields('ApplicationResponseDto'));
    expect(schema.properties?.note.nullable).toBe(true);
    expect(schema.properties?.rejectReasonCode.nullable).toBe(true);
    expect(schema.properties?.position.nullable).toBeUndefined();
  });

  it('links responses of routes to their schemas', () => {
    expect(getResponseSchema('/application', 'post', HttpStatus.CREATED)).toEqual(
      toRef('ApplicationResponseDto'),
    );
    expect(getResponseSchema('/application/{id}', 'get', HttpStatus.OK)).toEqual(
      toRef('ApplicationFullResponseDto'),
    );
    expect(getResponseSchema('/api-token/list', 'get', HttpStatus.OK)).toEqual({
      type: 'array',
      items: toRef('ApiTokenResponseDto'),
    });
    expect(getResponseSchema('/auth/login', 'post', HttpStatus.OK)).toEqual(
      toRef('AuthResponseDto'),
    );
    expect(getResponseSchema('/application', 'post', HttpStatus.CONFLICT)).toEqual(
      toRef('ErrorResponseDto'),
    );
  });

  it('describes a page of a search as the page fields plus the items', () => {
    const schema = getResponseSchema('/application/search', 'post', HttpStatus.OK);

    expect(schema.allOf?.[0]).toEqual(toRef('PageResponseDto'));
    expect(schema.allOf?.[1].properties?.items).toEqual({
      type: 'array',
      items: toRef('ApplicationResponseDto'),
    });

    expect(
      getResponseSchema('/company/search', 'post', HttpStatus.OK).allOf?.[1].properties?.items
        .items,
    ).toEqual(toRef('CompanyResponseDto'));
  });

  it('takes the limits of request fields from the validation decorators', () => {
    const applicationBody = getSchema('ApplicationValidatedDto');
    const registerBody = getSchema('RegisterValidatedDto');

    expect(applicationBody.properties?.position.maxLength).toBe(TEXT_MAX_LENGTH);
    expect(applicationBody.properties?.sourceCode.enum).toEqual(Object.values(SOURCE_CODES));
    expect(applicationBody.required?.sort()).toEqual([
      'companyId',
      'position',
      'sourceCode',
      'vacancyLink',
    ]);
    expect(applicationBody.properties?.resumeLink.nullable).toBe(true);
    expect(registerBody.properties?.firstName.maxLength).toBe(NAME_MAX_LENGTH);
    expect(registerBody.properties?.email.format).toBe('email');
  });

  it('describes the search request with nested pagination, sorting and filters', () => {
    const search = getSchema('SearchValidatedDto');

    expect(search.required).toEqual(['sorting']);
    expect(search.properties?.pagination).toEqual(toRef('PaginationValidatedDto'));
    expect(search.properties?.sorting).toEqual(toRef('SortingValidatedDto'));
    expect(search.properties?.filters).toEqual({
      type: 'array',
      items: toRef('FilterValidatedDto'),
    });
  });
});
