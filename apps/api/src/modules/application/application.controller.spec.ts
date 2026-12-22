import { Test, TestingModule } from '@nestjs/testing';
import {
  ApplicationDto,
  ApplicationRequestDto,
  EDITOR_TYPE_CODES,
  EditorDto,
  SOURCE_CODES,
} from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { KafkaService } from '../../kafka/kafka.service';
import { OutboxService } from '../../outbox/outbox.service';
import { RedisService } from '../../redis/redis.service';
import { ApplicationService } from './application.service';
import { AppModule } from '../../app/app.module';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';

const APPLICATION_URL = `/${GLOBAL_PREFIX}/application`;
const AUTHORIZATION = 'Bearer access-token';
const NOW = new Date('2026-12-08T10:00:00.000Z');
const APPLICATION_ID = randomUUID();
const COMPANY_ID = randomUUID();
const USER_ID = 'user-id';
const USER_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.user, tokenName: null };

const applicationDto: ApplicationDto = {
  id: APPLICATION_ID,
  position: 'Frontend developer',
  status: 'found',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'note',
  company: { id: COMPANY_ID, name: 'Company', logoUrl: null },
  sourceCode: SOURCE_CODES.telegram,
  createdAt: NOW.getTime(),
  updatedAt: NOW.getTime(),
  editedBy: USER_EDITOR,
  rejectReasonCode: null,
  rejectComment: null,
};

const body: ApplicationRequestDto = {
  position: 'Frontend developer',
  vacancyLink: 'https://example.com/vacancy',
  resumeLink: null,
  note: 'note',
  companyId: COMPANY_ID,
  sourceCode: SOURCE_CODES.telegram,
};

describe('ApplicationController', () => {
  let app: INestApplication;

  const serviceMock = {
    search: jest.fn(),
    get: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const jwtServiceMock = {
    verifyAsync: jest.fn(),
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
      .overrideProvider(ApplicationService)
      .useValue(serviceMock)
      .overrideProvider(JwtService)
      .useValue(jwtServiceMock)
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
    jwtServiceMock.verifyAsync.mockResolvedValue({ sub: USER_ID, email: 'email' });
  });

  describe('GET /api/application/:id', () => {
    it('returns application successfully', async () => {
      serviceMock.get.mockResolvedValue(applicationDto);

      const response = await request(app.getHttpServer())
        .get(`${APPLICATION_URL}/${APPLICATION_ID}`)
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(applicationDto);
      expect(serviceMock.get).toHaveBeenCalledWith(USER_ID, APPLICATION_ID);
    });

    it('returns 401 without the access token', async () => {
      await request(app.getHttpServer())
        .get(`${APPLICATION_URL}/${APPLICATION_ID}`)
        .expect(HttpStatus.UNAUTHORIZED);

      expect(serviceMock.get).not.toHaveBeenCalled();
    });

    it('returns 400 when the id is not a uuid', async () => {
      await request(app.getHttpServer())
        .get(`${APPLICATION_URL}/not-a-uuid`)
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.get).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/application/search', () => {
    const sorting = { sortBy: 'createdAt', sortOrder: 'desc' };
    const page = { items: [applicationDto], total: 1, page: 1, pageSize: 20 };

    it('returns the page with status 200', async () => {
      serviceMock.search.mockResolvedValue(page);

      const response = await request(app.getHttpServer())
        .post(`${APPLICATION_URL}/search`)
        .set('Authorization', AUTHORIZATION)
        .send({ sorting })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(page);
    });

    it('fills the first page and empty filters by default', async () => {
      serviceMock.search.mockResolvedValue(page);

      await request(app.getHttpServer())
        .post(`${APPLICATION_URL}/search`)
        .set('Authorization', AUTHORIZATION)
        .send({ sorting })
        .expect(HttpStatus.OK);

      expect(serviceMock.search).toHaveBeenCalledWith(USER_ID, {
        pagination: { page: 1, pageSize: 20 },
        sorting,
        filters: [],
      });
    });

    it('returns 400 without sorting', async () => {
      await request(app.getHttpServer())
        .post(`${APPLICATION_URL}/search`)
        .set('Authorization', AUTHORIZATION)
        .send({})
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.search).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/application', () => {
    it('returns the created application with status 201', async () => {
      serviceMock.create.mockResolvedValue(applicationDto);

      const response = await request(app.getHttpServer())
        .post(APPLICATION_URL)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.CREATED);

      expect(response.body).toEqual(applicationDto);
      expect(serviceMock.create).toHaveBeenCalledWith(USER_ID, body, USER_EDITOR);
    });

    it('cleans the input before passing it to the service', async () => {
      serviceMock.create.mockResolvedValue(applicationDto);

      await request(app.getHttpServer())
        .post(APPLICATION_URL)
        .set('Authorization', AUTHORIZATION)
        .send({
          ...body,
          position: '  Frontend developer ',
          note: ' note  ',
          status: 'OFFER',
          userId: 'another-user-id',
        })
        .expect(HttpStatus.CREATED);

      expect(serviceMock.create).toHaveBeenCalledWith(USER_ID, body, USER_EDITOR);
    });

    it('returns 400 on empty body', async () => {
      await request(app.getHttpServer())
        .post(APPLICATION_URL)
        .set('Authorization', AUTHORIZATION)
        .send({})
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.create).not.toHaveBeenCalled();
    });

    it('returns 400 when the vacancy link is not a url', async () => {
      await request(app.getHttpServer())
        .post(APPLICATION_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ ...body, vacancyLink: 'example' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.create).not.toHaveBeenCalled();
    });

    it('returns 400 when the source code is unknown', async () => {
      await request(app.getHttpServer())
        .post(APPLICATION_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ ...body, sourceCode: 'unknown' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.create).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/application/:id', () => {
    it('returns the updated application', async () => {
      serviceMock.update.mockResolvedValue(applicationDto);

      const response = await request(app.getHttpServer())
        .put(`${APPLICATION_URL}/${APPLICATION_ID}`)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(applicationDto);
      expect(serviceMock.update).toHaveBeenCalledWith(USER_ID, APPLICATION_ID, body, USER_EDITOR);
    });

    it('returns 400 when a part of the application is missing', async () => {
      await request(app.getHttpServer())
        .put(`${APPLICATION_URL}/${APPLICATION_ID}`)
        .set('Authorization', AUTHORIZATION)
        .send({ position: 'Frontend developer' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.update).not.toHaveBeenCalled();
    });

    it('returns 400 when the id is not a uuid', async () => {
      await request(app.getHttpServer())
        .put(`${APPLICATION_URL}/not-a-uuid`)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.update).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /api/application/:id', () => {
    it('deletes the application and returns 204 without a body', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${APPLICATION_URL}/${APPLICATION_ID}`)
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.NO_CONTENT);

      expect(response.body).toEqual({});
      expect(serviceMock.delete).toHaveBeenCalledWith(USER_ID, APPLICATION_ID);
    });

    it('returns 400 when the id is not a uuid', async () => {
      await request(app.getHttpServer())
        .delete(`${APPLICATION_URL}/not-a-uuid`)
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.delete).not.toHaveBeenCalled();
    });
  });
});
