import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../app/app.module';
import { AuthService } from './auth.service';
import { AuthResult } from './auth.type';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { PrismaService } from '../../prisma/prisma.service';
import { KafkaService } from '../../kafka/kafka.service';
import { OutboxService } from '../../outbox/outbox.service';
import { RedisService } from '../../redis/redis.service';
import { REFRESH_TOKEN_LIFETIME_MS } from './auth.const';
import { JwtService } from '@nestjs/jwt';
import { ApiTokenService } from '../api-token/api-token.service';
import { hashToken } from '../../core/hash/hash.utils';

const REFRESH_TOKEN = 'refresh-token';
const AUTH_URL = `/${GLOBAL_PREFIX}/auth`;

const session: AuthResult = {
  accessToken: 'access-token',
  refreshToken: REFRESH_TOKEN,
  user: {
    id: 'id',
    email: 'awd@awd.awd',
    firstName: 'firstName',
    lastName: 'lastName',
    emailVerified: false,
    emailNotifications: false,
  },
};

describe('AuthController', () => {
  let app: INestApplication;

  const authService = {
    register: jest.fn(),
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
    changePassword: jest.fn(),
    requestPasswordReset: jest.fn(),
    confirmPasswordReset: jest.fn(),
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
      .overrideProvider(AuthService)
      .useValue(authService)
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
  });

  describe('POST /api/auth/register', () => {
    it('returns the session without the refresh token', async () => {
      authService.register.mockResolvedValue(session);

      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/register`)
        .send({
          firstName: 'firstName',
          lastName: 'lastName',
          email: 'awd@awd.awd',
          password: 'password',
        })
        .expect(HttpStatus.CREATED);

      expect(response.body).toEqual({ accessToken: session.accessToken, user: session.user });
    });

    it('throw 400 error on empty body', async () => {
      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/register`)
        .send({})
        .expect(HttpStatus.BAD_REQUEST);

      expect(response.body).toMatchObject({ error: 'Bad Request' });
      expect(authService.register).not.toHaveBeenCalled();
    });

    it('cleans the input before passing it to the service', async () => {
      authService.register.mockResolvedValue(session);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/register`)
        .set('User-Agent', 'jest')
        .send({
          firstName: '  firstName ',
          lastName: ' lastName  ',
          email: '  AWD@Awd.awd ',
          password: ' password ',
          role: 'admin',
        })
        .expect(HttpStatus.CREATED);

      expect(authService.register).toHaveBeenCalledWith(
        {
          firstName: 'firstName',
          lastName: 'lastName',
          email: 'awd@awd.awd',
          password: ' password ',
        },
        'jest',
      );
    });

    it('with correct cookie flags', async () => {
      authService.register.mockResolvedValue(session);

      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/register`)
        .send({
          firstName: 'firstName',
          lastName: 'lastName',
          email: 'awd@awd.awd',
          password: 'password',
        })
        .expect(HttpStatus.CREATED);

      const cookie = response.headers['set-cookie'][0];

      expect(cookie).toContain(`refresh_token=${REFRESH_TOKEN}`);
      expect(cookie).toContain('Path=/api/auth');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain(`Max-Age=${REFRESH_TOKEN_LIFETIME_MS / 1000}`);
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns the session with status 200', async () => {
      authService.login.mockResolvedValue(session);

      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .set('User-Agent', 'jest')
        .send({ email: 'awd@awd.awd', password: 'password' })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual({ accessToken: session.accessToken, user: session.user });
      expect(authService.login).toHaveBeenCalledWith(
        { email: 'awd@awd.awd', password: 'password' },
        'jest',
      );
    });

    it('returns 400 when the password is missing', async () => {
      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send({ email: 'awd@awd.awd' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(authService.login).not.toHaveBeenCalled();
    });
  });

  describe('rate limit', () => {
    const CLIENT_IP = '203.0.113.7';
    const WINDOW_SECONDS = 600;
    const credentials = { email: 'awd@awd.awd', password: 'password' };

    it('counts the login by the address and by the email', async () => {
      authService.login.mockResolvedValue(session);
      redis.incrementExpiring.mockResolvedValue(1);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .set('X-Forwarded-For', CLIENT_IP)
        .send({ ...credentials, email: ' AWD@awd.awd ' })
        .expect(HttpStatus.OK);

      expect(redis.incrementExpiring.mock.calls).toEqual([
        [`rate-limit:frequent:ip:${CLIENT_IP}`, WINDOW_SECONDS],
        [`rate-limit:frequent:email:${hashToken(credentials.email)}`, WINDOW_SECONDS],
      ]);
    });

    it('takes the address added by the proxy, not the one sent by the client', async () => {
      authService.login.mockResolvedValue(session);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .set('X-Forwarded-For', `198.51.100.1, ${CLIENT_IP}`)
        .send(credentials)
        .expect(HttpStatus.OK);

      expect(redis.incrementExpiring).toHaveBeenCalledWith(
        `rate-limit:frequent:ip:${CLIENT_IP}`,
        WINDOW_SECONDS,
      );
    });

    it('answers 429 when the limit is over', async () => {
      redis.incrementExpiring.mockResolvedValue(21);

      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send(credentials)
        .expect(HttpStatus.TOO_MANY_REQUESTS);

      expect(response.body.message).toBe('Too many requests. Try again later');
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('does not count the email when the address is over the limit', async () => {
      redis.incrementExpiring.mockResolvedValue(21);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send(credentials)
        .expect(HttpStatus.TOO_MANY_REQUESTS);

      expect(redis.incrementExpiring).toHaveBeenCalledTimes(1);
    });

    it('answers 429 when only the limit of the email is over', async () => {
      redis.incrementExpiring.mockResolvedValueOnce(1).mockResolvedValueOnce(21);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send(credentials)
        .expect(HttpStatus.TOO_MANY_REQUESTS);
    });

    it('lets the request through at the limit itself', async () => {
      authService.login.mockResolvedValue(session);
      redis.incrementExpiring.mockResolvedValueOnce(20).mockResolvedValueOnce(20);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send(credentials)
        .expect(HttpStatus.OK);
    });

    it('lets the request through when Redis is unavailable', async () => {
      authService.login.mockResolvedValue(session);
      redis.incrementExpiring.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send(credentials)
        .expect(HttpStatus.OK);
    });

    it('counts only the address when the body has no email', async () => {
      await request(app.getHttpServer())
        .post(`${AUTH_URL}/login`)
        .send({ email: 42 })
        .expect(HttpStatus.BAD_REQUEST);

      expect(redis.incrementExpiring).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['post', 'register', 'frequent', 600],
      ['post', 'password-reset/request', 'rare', 3600],
      ['post', 'password-reset/confirm', 'occasional', 3600],
    ] as const)('limits %s /api/auth/%s', async (method, path, name, windowSeconds) => {
      redis.incrementExpiring.mockResolvedValue(1000);

      await request(app.getHttpServer())
        [method](`${AUTH_URL}/${path}`)
        .send({})
        .expect(HttpStatus.TOO_MANY_REQUESTS);

      expect(redis.incrementExpiring).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`^rate-limit:${name}:ip:`)),
        windowSeconds,
      );
    });

    it('limits the password change', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'user-id', email: credentials.email });
      redis.incrementExpiring.mockResolvedValue(21);

      await request(app.getHttpServer())
        .put(`${AUTH_URL}/password`)
        .set('Authorization', 'Bearer access-token')
        .send({ currentPassword: 'password', newPassword: 'new-password' })
        .expect(HttpStatus.TOO_MANY_REQUESTS);

      expect(redis.incrementExpiring).toHaveBeenCalledWith(
        expect.stringMatching(/^rate-limit:frequent:ip:/),
        WINDOW_SECONDS,
      );
      expect(authService.changePassword).not.toHaveBeenCalled();
    });

    it('does not count the password change without a session', async () => {
      await request(app.getHttpServer())
        .put(`${AUTH_URL}/password`)
        .send({ currentPassword: 'password', newPassword: 'new-password' })
        .expect(HttpStatus.UNAUTHORIZED);

      expect(redis.incrementExpiring).not.toHaveBeenCalled();
    });

    it('does not limit the refresh', async () => {
      authService.refresh.mockResolvedValue(session);

      await request(app.getHttpServer()).post(`${AUTH_URL}/refresh`).expect(HttpStatus.OK);

      expect(redis.incrementExpiring).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/logout', () => {
    it('passes the token from the cookie to the service', async () => {
      await request(app.getHttpServer())
        .post(`${AUTH_URL}/logout`)
        .set('Cookie', `refresh_token=${REFRESH_TOKEN}`)
        .expect(HttpStatus.NO_CONTENT);

      expect(authService.logout).toHaveBeenCalledWith(REFRESH_TOKEN);
    });

    it('clears the cookie', async () => {
      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/logout`)
        .set('Cookie', `refresh_token=${REFRESH_TOKEN}`)
        .expect(HttpStatus.NO_CONTENT);

      const cookie = response.headers['set-cookie'][0];

      expect(cookie).toContain('refresh_token=;');
      expect(cookie).toContain('Path=/api/auth');
      expect(cookie).toContain('Expires=Thu, 01 Jan 1970');
    });

    it('succeeds without a cookie', async () => {
      await request(app.getHttpServer()).post(`${AUTH_URL}/logout`).expect(HttpStatus.NO_CONTENT);

      expect(authService.logout).toHaveBeenCalledWith(null);
    });
  });

  describe('POST /api/auth/password-reset/request', () => {
    const url = `${AUTH_URL}/password-reset/request`;

    it('works without a session and normalizes the email', async () => {
      await request(app.getHttpServer())
        .post(url)
        .send({ email: '  User@Example.com ' })
        .expect(HttpStatus.NO_CONTENT);

      expect(authService.requestPasswordReset).toHaveBeenCalledWith({ email: 'user@example.com' });
    });

    it('returns 400 for an invalid email', async () => {
      await request(app.getHttpServer())
        .post(url)
        .send({ email: 'not-an-email' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(authService.requestPasswordReset).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/password-reset/confirm', () => {
    const url = `${AUTH_URL}/password-reset/confirm`;
    const body = { email: 'user@example.com', code: '042137', password: 'new-password' };

    it('works without a session', async () => {
      await request(app.getHttpServer()).post(url).send(body).expect(HttpStatus.NO_CONTENT);

      expect(authService.confirmPasswordReset).toHaveBeenCalledWith(body);
    });

    it('normalizes the email and trims the code', async () => {
      await request(app.getHttpServer())
        .post(url)
        .send({ ...body, email: ' User@Example.com ', code: ' 042137 ' })
        .expect(HttpStatus.NO_CONTENT);

      expect(authService.confirmPasswordReset).toHaveBeenCalledWith(body);
    });

    it.each([
      ['the password is too short', { ...body, password: '1234567' }],
      ['the password is too long', { ...body, password: 'a'.repeat(129) }],
      ['the password is missing', { ...body, password: undefined }],
      ['the email is missing', { ...body, email: undefined }],
      ['the email is invalid', { ...body, email: 'not-an-email' }],
      ['the code is missing', { ...body, code: undefined }],
      ['the code is too short', { ...body, code: '04213' }],
      ['the code is too long', { ...body, code: '0421370' }],
      ['the code has letters', { ...body, code: '04213a' }],
      ['the code is a number', { ...body, code: 421370 }],
    ])('returns 400 when %s', async (_, invalidBody) => {
      await request(app.getHttpServer()).post(url).send(invalidBody).expect(HttpStatus.BAD_REQUEST);

      expect(authService.confirmPasswordReset).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/auth/password', () => {
    const url = `${AUTH_URL}/password`;
    const body = { currentPassword: 'old-password', newPassword: 'new-password' };

    beforeEach(() => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'id', email: 'awd@awd.awd' });
      apiTokenService.authenticate.mockResolvedValue({ sub: 'id', email: 'awd@awd.awd' });
    });

    it('passes the user, the passwords and the refresh token of this session', async () => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', 'Bearer access-token')
        .set('Cookie', `refresh_token=${REFRESH_TOKEN}`)
        .send(body)
        .expect(HttpStatus.NO_CONTENT);

      expect(authService.changePassword).toHaveBeenCalledWith('id', body, REFRESH_TOKEN);
    });

    it('passes null when there is no cookie', async () => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', 'Bearer access-token')
        .send(body)
        .expect(HttpStatus.NO_CONTENT);

      expect(authService.changePassword).toHaveBeenCalledWith('id', body, null);
    });

    it.each([
      ['the new password is too short', { ...body, newPassword: '1234567' }],
      ['the new password is missing', { currentPassword: 'old-password' }],
      ['the current password is empty', { ...body, currentPassword: '' }],
    ])('returns 400 when %s', async (_, invalidBody) => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', 'Bearer access-token')
        .send(invalidBody)
        .expect(HttpStatus.BAD_REQUEST);

      expect(authService.changePassword).not.toHaveBeenCalled();
    });

    it('returns 401 without a session', async () => {
      await request(app.getHttpServer()).put(url).send(body).expect(HttpStatus.UNAUTHORIZED);

      expect(authService.changePassword).not.toHaveBeenCalled();
    });

    it('returns 403 for an API token', async () => {
      await request(app.getHttpServer())
        .put(url)
        .set('Authorization', 'Bearer vt_api-token')
        .send(body)
        .expect(HttpStatus.FORBIDDEN);

      expect(authService.changePassword).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('extracts refresh token from cookies', async () => {
      authService.refresh.mockResolvedValue(session);

      const response = await request(app.getHttpServer())
        .post(`${AUTH_URL}/refresh`)
        .set('Cookie', `refresh_token=${REFRESH_TOKEN}`)
        .set('User-Agent', 'jest')
        .send({})
        .expect(HttpStatus.OK);

      expect(response.body).toEqual({ accessToken: session.accessToken, user: session.user });
      expect(authService.refresh).toHaveBeenCalledWith(REFRESH_TOKEN, 'jest');
    });

    it('passes null when there is no cookie', async () => {
      authService.refresh.mockResolvedValue(session);

      await request(app.getHttpServer())
        .post(`${AUTH_URL}/refresh`)
        .set('User-Agent', 'jest')
        .expect(HttpStatus.OK);

      expect(authService.refresh).toHaveBeenCalledWith(null, 'jest');
    });
  });
});
