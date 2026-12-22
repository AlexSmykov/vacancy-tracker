import { Test, TestingModule } from '@nestjs/testing';
import { CompanyDto, CompanyRequestDto, EDITOR_TYPE_CODES, EditorDto } from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { KafkaService } from '../../kafka/kafka.service';
import { OutboxService } from '../../outbox/outbox.service';
import { RedisService } from '../../redis/redis.service';
import { CompanyService } from './company.service';
import { AppModule } from '../../app/app.module';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';

const COMPANY_URL = `/${GLOBAL_PREFIX}/company`;
const AUTHORIZATION = 'Bearer access-token';
const USER_ID = 'user-id';
const USER_EDITOR: EditorDto = { type: EDITOR_TYPE_CODES.user, tokenName: null };

const companyDto: CompanyDto = {
  id: 'company-id',
  name: 'Company',
  logoUrl: 'https://example.com/logo.png',
};

const body: CompanyRequestDto = {
  name: 'Company',
  logoUrl: 'https://example.com/logo.png',
};

describe('CompanyController', () => {
  let app: INestApplication;

  const serviceMock = {
    search: jest.fn(),
    create: jest.fn(),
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
      .overrideProvider(CompanyService)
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

  describe('POST /api/company/search', () => {
    const sorting = { sortBy: 'name', sortOrder: 'asc' };
    const page = { items: [companyDto], total: 1, page: 1, pageSize: 20 };

    it('returns the page with status 200', async () => {
      serviceMock.search.mockResolvedValue(page);

      const response = await request(app.getHttpServer())
        .post(`${COMPANY_URL}/search`)
        .set('Authorization', AUTHORIZATION)
        .send({ sorting })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(page);
      expect(serviceMock.search).toHaveBeenCalledWith(USER_ID, {
        pagination: { page: 1, pageSize: 20 },
        sorting,
        filters: [],
      });
    });

    it('returns 401 without the access token', async () => {
      await request(app.getHttpServer())
        .post(`${COMPANY_URL}/search`)
        .send({ sorting })
        .expect(HttpStatus.UNAUTHORIZED);

      expect(serviceMock.search).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/company', () => {
    it('returns the created company with status 201', async () => {
      serviceMock.create.mockResolvedValue(companyDto);

      const response = await request(app.getHttpServer())
        .post(COMPANY_URL)
        .set('Authorization', AUTHORIZATION)
        .send(body)
        .expect(HttpStatus.CREATED);

      expect(response.body).toEqual(companyDto);
      expect(serviceMock.create).toHaveBeenCalledWith(USER_ID, body, USER_EDITOR);
    });

    it('cleans the input before passing it to the service', async () => {
      serviceMock.create.mockResolvedValue(companyDto);

      await request(app.getHttpServer())
        .post(COMPANY_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ ...body, name: '  Company ', notes: 'notes', userId: 'another-user-id' })
        .expect(HttpStatus.CREATED);

      expect(serviceMock.create).toHaveBeenCalledWith(USER_ID, body, USER_EDITOR);
    });

    it('returns 400 when the name is empty', async () => {
      await request(app.getHttpServer())
        .post(COMPANY_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ ...body, name: '   ' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.create).not.toHaveBeenCalled();
    });

    it('returns 400 when the logo is not a url', async () => {
      await request(app.getHttpServer())
        .post(COMPANY_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ ...body, logoUrl: 'logo' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.create).not.toHaveBeenCalled();
    });
  });
});
