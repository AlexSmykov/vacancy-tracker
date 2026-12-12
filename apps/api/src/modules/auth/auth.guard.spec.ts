import { Controller, Get, HttpStatus, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { Public, SessionOnly } from './auth.decorator';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth.guard';
import { ApiTokenService } from '../api-token/api-token.service';

const TEST_URL = `/${GLOBAL_PREFIX}/test`;
const API_TOKEN = 'vt_api-token';

const user = { id: 'id', email: 'awd@awd.awd', firstName: 'firstName', lastName: 'lastName' };

describe('AuthGuard', () => {
  const publicFn = jest.fn();
  const privateFn = jest.fn();
  const sessionOnlyFn = jest.fn();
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

  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret', signOptions: { expiresIn: 60 } })],
      controllers: [MockController],
      providers: [
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: ApiTokenService, useValue: apiTokenService },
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
      apiTokenService.authenticate.mockResolvedValue({ sub: user.id, email: user.email });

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
      apiTokenService.authenticate.mockResolvedValue({ sub: user.id, email: user.email });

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
});
