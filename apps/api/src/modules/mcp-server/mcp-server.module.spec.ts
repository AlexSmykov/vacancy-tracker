import {
  BadRequestException,
  HttpStatus,
  INestApplication,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  APPLICATION_STATUS_CODES,
  DEFAULT_PAGE_SIZE,
  EDITOR_TYPE_CODES,
  EditorDto,
  FILTER_TYPE_CODES,
  REJECT_REASON_CODES,
  SOURCE_CODES,
  START_PAGE,
} from '@vacancy-tracker/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../../app/app.module';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { PrismaService } from '../../prisma/prisma.service';
import { KafkaService } from '../../kafka/kafka.service';
import { OutboxService } from '../../outbox/outbox.service';
import { RedisService } from '../../redis/redis.service';
import { ApiTokenService } from '../api-token/api-token.service';
import { ApplicationService } from '../application/application.service';
import { CompanyService } from '../company/company.service';

type ToolResult = {
  content: { type: string; text: string }[];
  isError?: boolean;
};

type ToolDescription = {
  name: string;
  annotations?: Record<string, boolean>;
};

const MCP_URL = `/${GLOBAL_PREFIX}/mcp`;
const DATA_PREFIX = 'data: ';
const ACCESS_TOKEN = 'access-token';
const API_TOKEN = 'vt_api-token';
const USER_ID = 'user-id';
const APPLICATION_ID = randomUUID();
const COMPANY_ID = randomUUID();
const USER_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.user, tokenName: null };
const TOKEN_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' };

const applicationInput = {
  position: 'Frontend developer',
  vacancyLink: 'https://example.com/vacancy',
  companyId: COMPANY_ID,
  sourceCode: SOURCE_CODES.telegram,
};

const applicationData = { ...applicationInput, resumeLink: null, note: null };

describe('McpServerModule', () => {
  let app: INestApplication;

  const applicationService = {
    search: jest.fn(),
    get: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    changeStatus: jest.fn(),
    delete: jest.fn(),
  };

  const companyService = {
    search: jest.fn(),
    create: jest.fn(),
  };

  const apiTokenService = { authenticate: jest.fn() };
  const jwtService = { verifyAsync: jest.fn() };

  async function send<T>(method: string, params?: object, token = ACCESS_TOKEN): Promise<T> {
    const response = await request(app.getHttpServer())
      .post(MCP_URL)
      .set('Accept', 'application/json, text/event-stream')
      .set('Authorization', `Bearer ${token}`)
      .send({ jsonrpc: '2.0', id: 1, method, params })
      .expect(HttpStatus.OK);

    const data = response.text.split('\n').find((line) => line.startsWith(DATA_PREFIX));

    return JSON.parse(data?.slice(DATA_PREFIX.length) ?? '{}').result as T;
  }

  function callTool(name: string, args: object = {}, token = ACCESS_TOKEN): Promise<ToolResult> {
    return send<ToolResult>('tools/call', { name, arguments: args }, token);
  }

  function getData(result: ToolResult): unknown {
    return result.isError ? null : JSON.parse(result.content[0].text);
  }

  function getError(result: ToolResult): string | null {
    return result.isError ? result.content[0].text : null;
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
      .overrideProvider(ApplicationService)
      .useValue(applicationService)
      .overrideProvider(CompanyService)
      .useValue(companyService)
      .overrideProvider(ApiTokenService)
      .useValue(apiTokenService)
      .overrideProvider(JwtService)
      .useValue(jwtService)
      .compile();

    app = module.createNestApplication({ logger: false });
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jwtService.verifyAsync.mockResolvedValue({ sub: USER_ID, email: 'email' });
  });

  describe('tools/list', () => {
    it('offers the tools for companies and applications', async () => {
      const { tools } = await send<{ tools: ToolDescription[] }>('tools/list');

      expect(tools.map((tool) => tool.name)).toEqual([
        'searchCompanies',
        'createCompany',
        'searchApplications',
        'createApplication',
        'getApplication',
        'updateApplication',
        'changeApplicationStatus',
        'deleteApplication',
      ]);
    });

    it('marks the tools that only read and the one that destroys', async () => {
      const { tools } = await send<{ tools: ToolDescription[] }>('tools/list');

      const marked = tools
        .filter((tool) => tool.annotations)
        .map((tool) => [tool.name, tool.annotations]);

      expect(marked).toEqual([
        ['searchCompanies', { readOnlyHint: true }],
        ['searchApplications', { readOnlyHint: true }],
        ['getApplication', { readOnlyHint: true }],
        ['deleteApplication', { destructiveHint: true }],
      ]);
    });
  });

  describe('searchCompanies', () => {
    const page = { items: [], total: 0 };

    it('looks for the companies of the user by a part of the name', async () => {
      companyService.search.mockResolvedValue(page);

      const result = await callTool('searchCompanies', { name: 'acme' });

      expect(getData(result)).toEqual(page);
      expect(companyService.search).toHaveBeenCalledWith(USER_ID, {
        pagination: { page: START_PAGE, pageSize: DEFAULT_PAGE_SIZE },
        sorting: { sortBy: 'name', sortOrder: 'asc' },
        filters: [{ field: 'name', type: FILTER_TYPE_CODES.Like, value: 'acme' }],
      });
    });

    it('returns all companies of the user without a name', async () => {
      companyService.search.mockResolvedValue(page);

      await callTool('searchCompanies');

      expect(companyService.search.mock.calls[0][1].filters).toEqual([]);
    });
  });

  describe('createCompany', () => {
    const company = { id: COMPANY_ID, name: 'Acme', logoUrl: null };

    it('creates a company for the user', async () => {
      companyService.create.mockResolvedValue(company);

      const result = await callTool('createCompany', { name: '  Acme  ' });

      expect(getData(result)).toEqual(company);
      expect(companyService.create).toHaveBeenCalledWith(
        USER_ID,
        { name: 'Acme', logoUrl: null },
        USER_EDITOR,
      );
    });

    it('refuses a blank name', async () => {
      const result = await callTool('createCompany', { name: '   ' });

      expect(getError(result)).not.toBeNull();
      expect(companyService.create).not.toHaveBeenCalled();
    });

    it('refuses a logo link without a protocol', async () => {
      const result = await callTool('createCompany', { name: 'Acme', logoUrl: 'example.com/logo' });

      expect(getError(result)).not.toBeNull();
      expect(companyService.create).not.toHaveBeenCalled();
    });
  });

  describe('searchApplications', () => {
    const page = { items: [], total: 0 };

    it('returns the first page of the latest changed applications by default', async () => {
      applicationService.search.mockResolvedValue(page);

      const result = await callTool('searchApplications');

      expect(getData(result)).toEqual(page);
      expect(applicationService.search).toHaveBeenCalledWith(USER_ID, {
        pagination: { page: START_PAGE, pageSize: DEFAULT_PAGE_SIZE },
        sorting: { sortBy: 'updatedAt', sortOrder: 'desc' },
        filters: [],
      });
    });

    it('turns the arguments into filters, sorting and a page', async () => {
      applicationService.search.mockResolvedValue(page);

      await callTool('searchApplications', {
        position: 'angular',
        companyName: 'acme',
        statuses: [APPLICATION_STATUS_CODES.applied, APPLICATION_STATUS_CODES.interview],
        createdFrom: '2026-12-01T00:00:00+03:00',
        updatedTo: '2026-12-10T00:00:00Z',
        sortBy: 'createdAt',
        sortOrder: 'asc',
        page: 2,
        pageSize: 50,
      });

      expect(applicationService.search).toHaveBeenCalledWith(USER_ID, {
        pagination: { page: 2, pageSize: 50 },
        sorting: { sortBy: 'createdAt', sortOrder: 'asc' },
        filters: [
          { field: 'position', type: FILTER_TYPE_CODES.Like, value: 'angular' },
          { field: 'company.name', type: FILTER_TYPE_CODES.Like, value: 'acme' },
          {
            field: 'status',
            type: FILTER_TYPE_CODES.In,
            values: [APPLICATION_STATUS_CODES.applied, APPLICATION_STATUS_CODES.interview],
          },
          { field: 'createdAt', type: FILTER_TYPE_CODES.Range, from: '2026-12-01T00:00:00+03:00' },
          { field: 'updatedAt', type: FILTER_TYPE_CODES.Range, to: '2026-12-10T00:00:00Z' },
        ],
      });
    });

    it.each([
      ['an unknown status', { statuses: ['hired'] }],
      ['a date without a time zone', { createdFrom: '2026-12-01T00:00:00' }],
      ['an unknown sorting field', { sortBy: 'userId' }],
      ['a page before the first one', { page: 0 }],
      ['a page that is too big', { pageSize: 101 }],
    ])('refuses %s', async (_name, args) => {
      const result = await callTool('searchApplications', args);

      expect(getError(result)).not.toBeNull();
      expect(applicationService.search).not.toHaveBeenCalled();
    });
  });

  describe('createApplication', () => {
    it('creates an application of the user with empty optional fields', async () => {
      applicationService.create.mockResolvedValue({ id: APPLICATION_ID });

      const result = await callTool('createApplication', applicationInput);

      expect(getData(result)).toEqual({ id: APPLICATION_ID });
      expect(applicationService.create).toHaveBeenCalledWith(USER_ID, applicationData, USER_EDITOR);
    });

    it('passes the api token as the editor', async () => {
      apiTokenService.authenticate.mockResolvedValue({
        sub: USER_ID,
        email: 'email',
        editor: TOKEN_EDITOR,
      });

      await callTool('createApplication', applicationInput, API_TOKEN);

      expect(applicationService.create).toHaveBeenCalledWith(
        USER_ID,
        applicationData,
        TOKEN_EDITOR,
      );
    });

    it('does not let the caller set the fields that are not in the schema', async () => {
      await callTool('createApplication', {
        ...applicationInput,
        status: APPLICATION_STATUS_CODES.offer,
        userId: 'another-user-id',
      });

      expect(applicationService.create).toHaveBeenCalledWith(USER_ID, applicationData, USER_EDITOR);
    });

    it.each([
      ['a blank position', { position: '   ' }],
      ['a vacancy link without a protocol', { vacancyLink: 'example.com/vacancy' }],
      ['a vacancy link that is not a web address', { vacancyLink: 'javascript:alert(1)' }],
      ['a company id that is not a uuid', { companyId: 'company-id' }],
      ['an unknown source', { sourceCode: 'newspaper' }],
    ])('refuses %s', async (_name, changes) => {
      const result = await callTool('createApplication', { ...applicationInput, ...changes });

      expect(getError(result)).not.toBeNull();
      expect(applicationService.create).not.toHaveBeenCalled();
    });
  });

  describe('getApplication', () => {
    it('returns the application of the user', async () => {
      applicationService.get.mockResolvedValue({ id: APPLICATION_ID, statusHistory: [] });

      const result = await callTool('getApplication', { applicationId: APPLICATION_ID });

      expect(getData(result)).toEqual({ id: APPLICATION_ID, statusHistory: [] });
      expect(applicationService.get).toHaveBeenCalledWith(USER_ID, APPLICATION_ID);
    });

    it('refuses an id that is not a uuid', async () => {
      const result = await callTool('getApplication', { applicationId: 'application-id' });

      expect(getError(result)).not.toBeNull();
      expect(applicationService.get).not.toHaveBeenCalled();
    });

    it('tells the reason when the service refuses', async () => {
      applicationService.get.mockRejectedValue(new NotFoundException('Application not found'));

      const result = await callTool('getApplication', { applicationId: APPLICATION_ID });

      expect(getError(result)).toBe('Application not found');
    });

    it('hides the details of an unexpected error', async () => {
      applicationService.get.mockRejectedValue(new Error('Connection to the database is lost'));

      const result = await callTool('getApplication', { applicationId: APPLICATION_ID });

      expect(getError(result)).toBe('Internal server error');
    });
  });

  describe('updateApplication', () => {
    it('updates the application of the user', async () => {
      applicationService.update.mockResolvedValue({ id: APPLICATION_ID });

      const result = await callTool('updateApplication', {
        ...applicationInput,
        applicationId: APPLICATION_ID,
        position: '  Senior developer  ',
      });

      expect(getData(result)).toEqual({ id: APPLICATION_ID });
      expect(applicationService.update).toHaveBeenCalledWith(
        USER_ID,
        APPLICATION_ID,
        { ...applicationData, applicationId: APPLICATION_ID, position: 'Senior developer' },
        USER_EDITOR,
      );
    });

    it.each([
      ['a missing application id', { applicationId: undefined }],
      ['a blank position', { position: '   ' }],
      ['a vacancy link that is not a web address', { vacancyLink: 'javascript:alert(1)' }],
    ])('refuses %s', async (_name, changes) => {
      const result = await callTool('updateApplication', {
        ...applicationInput,
        applicationId: APPLICATION_ID,
        ...changes,
      });

      expect(getError(result)).not.toBeNull();
      expect(applicationService.update).not.toHaveBeenCalled();
    });
  });

  describe('changeApplicationStatus', () => {
    it('changes the status of the application of the user', async () => {
      applicationService.changeStatus.mockResolvedValue({ id: APPLICATION_ID });

      const result = await callTool('changeApplicationStatus', {
        applicationId: APPLICATION_ID,
        status: APPLICATION_STATUS_CODES.applied,
        comment: '  Sent CV  ',
      });

      expect(getData(result)).toEqual({ id: APPLICATION_ID });
      expect(applicationService.changeStatus).toHaveBeenCalledWith(
        USER_ID,
        APPLICATION_ID,
        {
          applicationId: APPLICATION_ID,
          status: APPLICATION_STATUS_CODES.applied,
          rejectReasonCode: null,
          comment: 'Sent CV',
        },
        USER_EDITOR,
      );
    });

    it('passes the reject reason and the api token as the editor', async () => {
      apiTokenService.authenticate.mockResolvedValue({
        sub: USER_ID,
        email: 'email',
        editor: TOKEN_EDITOR,
      });

      await callTool(
        'changeApplicationStatus',
        {
          applicationId: APPLICATION_ID,
          status: APPLICATION_STATUS_CODES.rejected,
          rejectReasonCode: REJECT_REASON_CODES.noResponse,
        },
        API_TOKEN,
      );

      expect(applicationService.changeStatus).toHaveBeenCalledWith(
        USER_ID,
        APPLICATION_ID,
        {
          applicationId: APPLICATION_ID,
          status: APPLICATION_STATUS_CODES.rejected,
          rejectReasonCode: REJECT_REASON_CODES.noResponse,
          comment: null,
        },
        TOKEN_EDITOR,
      );
    });

    it.each([
      ['a missing application id', { applicationId: undefined }],
      ['an unknown status', { status: 'hired' }],
      ['an unknown reject reason', { rejectReasonCode: 'ghosted' }],
    ])('refuses %s', async (_name, changes) => {
      const result = await callTool('changeApplicationStatus', {
        applicationId: APPLICATION_ID,
        status: APPLICATION_STATUS_CODES.applied,
        ...changes,
      });

      expect(getError(result)).not.toBeNull();
      expect(applicationService.changeStatus).not.toHaveBeenCalled();
    });

    it('tells the reason when the service refuses the change', async () => {
      applicationService.changeStatus.mockRejectedValue(
        new BadRequestException('New status identical to old'),
      );

      const result = await callTool('changeApplicationStatus', {
        applicationId: APPLICATION_ID,
        status: APPLICATION_STATUS_CODES.found,
      });

      expect(getError(result)).toBe('New status identical to old');
    });
  });

  describe('deleteApplication', () => {
    it('deletes the application of the user', async () => {
      applicationService.delete.mockResolvedValue(undefined);

      const result = await callTool('deleteApplication', { applicationId: APPLICATION_ID });

      expect(getError(result)).toBeNull();
      expect(applicationService.delete).toHaveBeenCalledWith(USER_ID, APPLICATION_ID);
    });

    it('refuses an id that is not a uuid', async () => {
      const result = await callTool('deleteApplication', { applicationId: 'application-id' });

      expect(getError(result)).not.toBeNull();
      expect(applicationService.delete).not.toHaveBeenCalled();
    });
  });
});
