import { Controller, Get, HttpStatus, INestApplication, Injectable } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EDITOR_TYPE_CODES } from '@vacancy-tracker/core';
import request from 'supertest';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { CurrentUser, Public, SessionOnly } from './auth.decorator';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { McpModule, Tool } from '@nestjs/mcp';
import { AuthGuard } from './auth.guard';
import { ApiTokenService } from '../api-token/api-token.service';
import { AuthenticatedUser } from './auth.type';

const TEST_URL = `/${GLOBAL_PREFIX}/test`;
const MCP_URL = `/${GLOBAL_PREFIX}/mcp`;
const API_TOKEN = 'vt_api-token';
const TOOL_NAME = 'current_user';

const user = { id: 'id', email: 'awd@awd.awd', firstName: 'firstName', lastName: 'lastName' };
const tokenUser = {
  sub: user.id,
  email: user.email,
  editor: { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' },
};

describe('AuthGuard', () => {
  const publicFn = jest.fn();
  const privateFn = jest.fn();
  const sessionOnlyFn = jest.fn();
  const toolFn = jest.fn();
  const apiTokenService = { authenticate: jest.fn() };

  @Controller('test')
  class MockController {
    @Public()
    @Get('public')
    publicEndpoint() {
      return publicFn();
    }

    @Get('private')
    privateEndpoint() {
      return privateFn();
    }

    @SessionOnly()
    @Get('session-only')
    sessionOnlyEndpoint() {
      return sessionOnlyFn();
    }
  }

  @Injectable()
  class MockTools {
    @Tool({ name: TOOL_NAME })
    currentUser(_input: unknown, @CurrentUser() current: AuthenticatedUser) {
      return toolFn(current);
    }
  }

  const callTool = () =>
    request(app.getHttpServer())
      .post(MCP_URL)
      .set('Accept', 'application/json, text/event-stream')
      .send({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: TOOL_NAME } });

  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({ secret: 'test-secret', signOptions: { expiresIn: 60 } }),
        McpModule.forRoot({ name: 'test', version: '1.0.0' }),
      ],
      controllers: [MockController],
      providers: [
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: ApiTokenService, useValue: apiTokenService },
        MockTools,
      ],
    }).compile();

    jwtService = module.get(JwtService);
    app = module.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('public endpoint', () => {
    it('available without token', async () => {
      publicFn.mockResolvedValue({});

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/public`)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual({});
      expect(publicFn).toHaveBeenCalled();
    });

    it('available with token', async () => {
      publicFn.mockResolvedValue({});
      const accessToken = await jwtService.signAsync({ sub: user.id, email: user.email });

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/public`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual({});
      expect(publicFn).toHaveBeenCalled();
    });
  });

  describe('private endpoint', () => {
    it('not available without token', async () => {
      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/private`)
        .expect(HttpStatus.UNAUTHORIZED);

      expect(response.body).toMatchObject({ error: 'Unauthorized' });
      expect(privateFn).not.toHaveBeenCalled();
    });

    it('not available with invalid token', async () => {
      const accessToken = await jwtService.signAsync(
        { sub: user.id, email: user.email },
        { secret: 'wrong-secret' },
      );

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/private`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(HttpStatus.UNAUTHORIZED);

      expect(response.body).toMatchObject({ error: 'Unauthorized' });
      expect(privateFn).not.toHaveBeenCalled();
    });

    it('available with token', async () => {
      privateFn.mockResolvedValue({});
      const accessToken = await jwtService.signAsync({ sub: user.id, email: user.email });

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/private`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual({});
      expect(privateFn).toHaveBeenCalled();
    });
  });

  describe('api token', () => {
    it('private endpoint is available with a valid api token', async () => {
      privateFn.mockResolvedValue({});
      apiTokenService.authenticate.mockResolvedValue(tokenUser);

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/private`)
        .set('Authorization', `Bearer ${API_TOKEN}`)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual({});
      expect(apiTokenService.authenticate).toHaveBeenCalledWith(API_TOKEN);
      expect(privateFn).toHaveBeenCalled();
    });

    it('private endpoint is not available with an unknown api token', async () => {
      apiTokenService.authenticate.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/private`)
        .set('Authorization', `Bearer ${API_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED);

      expect(response.body).toMatchObject({ error: 'Unauthorized' });
      expect(privateFn).not.toHaveBeenCalled();
    });

    it('session only endpoint is forbidden with a valid api token', async () => {
      apiTokenService.authenticate.mockResolvedValue(tokenUser);

      const response = await request(app.getHttpServer())
        .get(`${TEST_URL}/session-only`)
        .set('Authorization', `Bearer ${API_TOKEN}`)
        .expect(HttpStatus.FORBIDDEN);

      expect(response.body).toMatchObject({ error: 'Forbidden' });
      expect(sessionOnlyFn).not.toHaveBeenCalled();
    });

    it('session only endpoint is not available with an unknown api token', async () => {
      apiTokenService.authenticate.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get(`${TEST_URL}/session-only`)
        .set('Authorization', `Bearer ${API_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED);

      expect(sessionOnlyFn).not.toHaveBeenCalled();
    });

    it('session only endpoint is available with the access token', async () => {
      sessionOnlyFn.mockResolvedValue({});
      const accessToken = await jwtService.signAsync({ sub: user.id, email: user.email });

      await request(app.getHttpServer())
        .get(`${TEST_URL}/session-only`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(HttpStatus.OK);

      expect(apiTokenService.authenticate).not.toHaveBeenCalled();
      expect(sessionOnlyFn).toHaveBeenCalled();
    });
  });

  describe('mcp', () => {
    it('tool is not available without token', async () => {
      await callTool().expect(HttpStatus.UNAUTHORIZED);

      expect(toolFn).not.toHaveBeenCalled();
    });

    it('tool is not available with an unknown api token', async () => {
      apiTokenService.authenticate.mockResolvedValue(null);

      await callTool().set('Authorization', `Bearer ${API_TOKEN}`).expect(HttpStatus.UNAUTHORIZED);

      expect(toolFn).not.toHaveBeenCalled();
    });

    it('tool gets the user of a valid api token', async () => {
      toolFn.mockResolvedValue('ok');
      apiTokenService.authenticate.mockResolvedValue(tokenUser);

      const response = await callTool()
        .set('Authorization', `Bearer ${API_TOKEN}`)
        .expect(HttpStatus.OK);

      expect(response.text).toContain('"text":"ok"');
      expect(apiTokenService.authenticate).toHaveBeenCalledTimes(1);
      expect(toolFn).toHaveBeenCalledWith(tokenUser);
    });

    it('tool gets the user of an access token as the editor', async () => {
      toolFn.mockResolvedValue('ok');
      const accessToken = await jwtService.signAsync({ sub: user.id, email: user.email });

      await callTool().set('Authorization', `Bearer ${accessToken}`).expect(HttpStatus.OK);

      expect(apiTokenService.authenticate).not.toHaveBeenCalled();
      expect(toolFn).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: user.id,
          email: user.email,
          editor: { type: EDITOR_TYPE_CODES.user, tokenName: null },
        }),
      );
    });

    it('tool call is rejected when the request has no user', async () => {
      const guard = new AuthGuard(jwtService, new Reflector(), apiTokenService as never);
      const context = new ExecutionContextHost([{}, { request: { headers: {} } }]);
      context.setType('mcp');

      await expect(guard.canActivate(context)).resolves.toBe(false);
    });
  });
});
