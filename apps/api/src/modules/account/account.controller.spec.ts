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
    requestEmailVerification: jest.fn(),
    confirmEmailVerification: jest.fn(),
    updateProfile: jest.fn(),
    updateNotifications: jest.fn(),
  };

  const jwtService = {
    verifyAsync: jest.fn(),
  };

  const apiTokenService = {
    authenticate: jest.fn(),
  };

  const redis = {
    incrementExpiring: jest.fn(),
  };

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(RedisService)
      .useValue(redis)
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

  describe('rate limit', () => {
    it.each([
      ['email-verification/request', 'rare'],
      ['email-verification/confirm', 'occasional'],
    ])('limits POST /api/account/%s with the preset %s', async (path, name) => {
      redis.incrementExpiring.mockResolvedValue(11);

      const response = await request(app.getHttpServer())
        .post(`${ACCOUNT_URL}/${path}`)
        .set('Authorization', AUTHORIZATION)
        .send({ code: '042137' })
        .expect(HttpStatus.TOO_MANY_REQUESTS);

      expect(response.body.message).toBe('Too many requests. Try again later');
      expect(redis.incrementExpiring.mock.calls).toEqual([
        [expect.stringMatching(new RegExp(`^rate-limit:${name}:ip:`)), 3600],
      ]);
      expect(accountService.requestEmailVerification).not.toHaveBeenCalled();
      expect(accountService.confirmEmailVerification).not.toHaveBeenCalled();
    });

    it('does not limit the profile', async () => {
      accountService.updateProfile.mockResolvedValue(user);

      await request(app.getHttpServer())
        .put(`${ACCOUNT_URL}/profile`)
        .set('Authorization', AUTHORIZATION)
        .send({ firstName: 'Alex', lastName: 'Doe' })
        .expect(HttpStatus.OK);

      expect(redis.incrementExpiring).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/account/email-verification/request', () => {
    const url = `${ACCOUNT_URL}/email-verification/request`;

    it('sends the code to the current user', async () => {
      await request(app.getHttpServer())
        .post(url)
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.NO_CONTENT);

      expect(accountService.requestEmailVerification).toHaveBeenCalledWith(USER_ID);
    });

    it('returns 401 without a session', async () => {
      await request(app.getHttpServer()).post(url).expect(HttpStatus.UNAUTHORIZED);

      expect(accountService.requestEmailVerification).not.toHaveBeenCalled();
    });

    it('returns 403 for an API token', async () => {
      await request(app.getHttpServer())
        .post(url)
        .set('Authorization', API_TOKEN_AUTHORIZATION)
        .expect(HttpStatus.FORBIDDEN);

      expect(accountService.requestEmailVerification).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/account/email-verification/confirm', () => {
    const url = `${ACCOUNT_URL}/email-verification/confirm`;

    it('confirms the email of the current user with the trimmed code and returns the user', async () => {
      accountService.confirmEmailVerification.mockResolvedValue(user);

      const response = await request(app.getHttpServer())
        .post(url)
        .set('Authorization', AUTHORIZATION)
        .send({ code: ' 042137 ', extra: 'field' })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(user);
      expect(accountService.confirmEmailVerification).toHaveBeenCalledWith(USER_ID, {
        code: '042137',
      });
    });

    it.each([
      ['is missing', {}],
      ['is empty', { code: '' }],
      ['is not a string', { code: 42137 }],
      ['is too short', { code: '04213' }],
      ['is too long', { code: '0421370' }],
      ['has letters', { code: '04213a' }],
    ])('returns 400 when the code %s', async (_, body) => {
      await request(app.getHttpServer())
        .post(url)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.BAD_REQUEST);

      expect(accountService.confirmEmailVerification).not.toHaveBeenCalled();
    });

    it('returns 401 without a session', async () => {
      await request(app.getHttpServer())
        .post(url)
        .send({ code: '042137' })
        .expect(HttpStatus.UNAUTHORIZED);

      expect(accountService.confirmEmailVerification).not.toHaveBeenCalled();
    });

    it('returns 403 for an API token', async () => {
      await request(app.getHttpServer())
        .post(url)
        .set('Authorization', API_TOKEN_AUTHORIZATION)
        .send({ code: '042137' })
        .expect(HttpStatus.FORBIDDEN);

      expect(accountService.confirmEmailVerification).not.toHaveBeenCalled();
    });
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
