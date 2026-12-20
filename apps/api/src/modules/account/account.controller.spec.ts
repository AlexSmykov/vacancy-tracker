import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthUserDto } from '@vacancy-tracker/core';
import request from 'supertest';
import { AppModule } from '../../app/app.module';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { KafkaService } from '../../kafka/kafka.service';
import { OutboxService } from '../../outbox/outbox.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ApiTokenService } from '../api-token/api-token.service';
import { AccountService } from './account.service';

const USER_ID = 'user-id';
const AUTHORIZATION = 'Bearer access-token';
const API_TOKEN_AUTHORIZATION = 'Bearer vt_api-token';
const ACCOUNT_URL = `/${GLOBAL_PREFIX}/account`;

const user: AuthUserDto = {
  id: USER_ID,
  email: 'user@example.com',
  firstName: 'Alex',
  lastName: 'Doe',
  emailVerified: true,
  emailNotifications: true,
};

describe('AccountController', () => {
  let app: INestApplication;

  const accountService = {
    updateProfile: jest.fn(),
    updateNotifications: jest.fn(),
  };

  const jwtService = {
    verifyAsync: jest.fn(),
  };

  const apiTokenService = {
    authenticate: jest.fn(),
  };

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
      .overrideProvider(AccountService)
      .useValue(accountService)
      .overrideProvider(JwtService)
      .useValue(jwtService)
      .overrideProvider(ApiTokenService)
      .useValue(apiTokenService)
      .compile();

    app = module.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jwtService.verifyAsync.mockResolvedValue({ sub: USER_ID, email: user.email });
    apiTokenService.authenticate.mockResolvedValue({ sub: USER_ID, email: user.email });
  });

  describe('PUT /api/account/profile', () => {
    const url = `${ACCOUNT_URL}/profile`;

    it('saves the trimmed name and returns the user', async () => {
      accountService.updateProfile.mockResolvedValue(user);

      const response = await request(app.getHttpServer())
        .put(url)
        .set('Authorization', AUTHORIZATION)
        .send({ firstName: '  Alex ', lastName: ' Doe  ' })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(user);
      expect(accountService.updateProfile).toHaveBeenCalledWith(USER_ID, {
        firstName: 'Alex',
        lastName: 'Doe',
      });
    });

    it.each([
      ['the first name is blank', { firstName: '   ', lastName: 'Doe' }],
      ['the last name is missing', { firstName: 'Alex' }],
      ['the first name is too long', { firstName: 'a'.repeat(101), lastName: 'Doe' }],
    ])('returns 400 when %s', async (_, body) => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.BAD_REQUEST);

      expect(accountService.updateProfile).not.toHaveBeenCalled();
    });

    it('returns 401 without a session', async () => {
      await request(app.getHttpServer())
        .put(url)
        .send({ firstName: 'Alex', lastName: 'Doe' })
        .expect(HttpStatus.UNAUTHORIZED);
    });

    it('returns 403 for an API token', async () => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', API_TOKEN_AUTHORIZATION)
        .send({ firstName: 'Alex', lastName: 'Doe' })
        .expect(HttpStatus.FORBIDDEN);

      expect(accountService.updateProfile).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/account/notifications', () => {
    const url = `${ACCOUNT_URL}/notifications`;

    it('saves the setting and returns the user', async () => {
      accountService.updateNotifications.mockResolvedValue(user);

      const response = await request(app.getHttpServer())
        .put(url)
        .set('Authorization', AUTHORIZATION)
        .send({ emailNotifications: true })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(user);
      expect(accountService.updateNotifications).toHaveBeenCalledWith(USER_ID, {
        emailNotifications: true,
      });
    });

    it.each([
      ['is missing', {}],
      ['is a string', { emailNotifications: 'true' }],
    ])('returns 400 when the flag %s', async (_, body) => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.BAD_REQUEST);

      expect(accountService.updateNotifications).not.toHaveBeenCalled();
    });

    it('returns 401 without a session', async () => {
      await request(app.getHttpServer())
        .put(url)
        .send({ emailNotifications: true })
        .expect(HttpStatus.UNAUTHORIZED);
    });
  });
});
