import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { DashboardDto } from '@vacancy-tracker/core';
import request from 'supertest';
import { AppModule } from '../../app/app.module';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { PrismaService } from '../../prisma/prisma.service';
import { DashboardService } from './dashboard.service';

const DASHBOARD_URL = `/${GLOBAL_PREFIX}/dashboard`;
const AUTHORIZATION = 'Bearer access-token';
const USER_ID = 'user-id';

const dashboard: DashboardDto = {
  total: 1,
  statuses: [{ status: 'found', count: 1 }],
  funnel: { applied: 0, interview: 0, offer: 0 },
  sources: [{ sourceCode: 'linkedin', total: 1, applied: 0, interview: 0 }],
  rejectReasons: [],
  weeks: [{ weekStart: 0, found: 1, applied: 0 }],
  waiting: [],
  waitingTotal: 0,
};

describe('DashboardController', () => {
  let app: INestApplication;

  const serviceMock = {
    get: jest.fn(),
  };

  const jwtServiceMock = {
    verifyAsync: jest.fn(),
  };

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(DashboardService)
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

  describe('GET /api/dashboard', () => {
    it('returns the statistics of the user', async () => {
      serviceMock.get.mockResolvedValue(dashboard);

      const response = await request(app.getHttpServer())
        .get(DASHBOARD_URL)
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(dashboard);
      expect(serviceMock.get).toHaveBeenCalledWith(USER_ID, { period: 'all', sourceCodes: [] });
    });

    it('passes the period and the chosen sources to the service', async () => {
      serviceMock.get.mockResolvedValue(dashboard);

      await request(app.getHttpServer())
        .get(DASHBOARD_URL)
        .query({ period: 'days30', sourceCodes: ['linkedin', 'telegram'] })
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.OK);

      expect(serviceMock.get).toHaveBeenCalledWith(USER_ID, {
        period: 'days30',
        sourceCodes: ['linkedin', 'telegram'],
      });
    });

    it('takes a single source as a list of one', async () => {
      serviceMock.get.mockResolvedValue(dashboard);

      await request(app.getHttpServer())
        .get(DASHBOARD_URL)
        .query({ sourceCodes: 'linkedin' })
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.OK);

      expect(serviceMock.get).toHaveBeenCalledWith(USER_ID, {
        period: 'all',
        sourceCodes: ['linkedin'],
      });
    });

    it('returns 400 for an unknown period or source', async () => {
      await request(app.getHttpServer())
        .get(DASHBOARD_URL)
        .query({ period: 'year' })
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.BAD_REQUEST);

      await request(app.getHttpServer())
        .get(DASHBOARD_URL)
        .query({ sourceCodes: ['linkedin', 'unknown'] })
        .set('Authorization', AUTHORIZATION)
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.get).not.toHaveBeenCalled();
    });

    it('returns 401 without the access token', async () => {
      await request(app.getHttpServer()).get(DASHBOARD_URL).expect(HttpStatus.UNAUTHORIZED);

      expect(serviceMock.get).not.toHaveBeenCalled();
    });
  });
});
