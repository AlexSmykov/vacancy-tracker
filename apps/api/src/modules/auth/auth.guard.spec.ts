import { Controller, Get, HttpStatus, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { Public } from './auth.decorator';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth.guard';

const TEST_URL = `/${GLOBAL_PREFIX}/test`;

const user = { id: 'id', email: 'awd@awd.awd', firstName: 'firstName', lastName: 'lastName' };

describe('AuthGuard', () => {
  const publicFn = jest.fn();
  const privateFn = jest.fn();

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
  }

  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret', signOptions: { expiresIn: 60 } })],
      controllers: [MockController],
      providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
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
});
