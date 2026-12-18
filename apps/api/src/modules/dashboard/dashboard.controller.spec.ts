import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { DashboardDto, SearchFilter } from '@vacancy-tracker/core';
import request from 'supertest';
import { AppModule } from '../../app/app.module';
import { GLOBAL_PREFIX, setupApp } from '../../app/app.setup';
import { PrismaService } from '../../prisma/prisma.service';
import { KafkaService } from '../../kafka/kafka.service';
import { OutboxService } from '../../outbox/outbox.service';
import { RedisService } from '../../redis/redis.service';
import { DashboardService } from './dashboard.service';

const SEARCH_URL = `/${GLOBAL_PREFIX}/dashboard/search`;
const AUTHORIZATION = 'Bearer access-token';
const USER_ID = 'user-id';

const filters: SearchFilter[] = [
  {
    field: 'createdAt',
    type: 'range',
    from: '2026-12-01T00:00:00.000Z',
    to: '2026-12-15T23:59:59.999Z',
  },
  { field: 'source.code', type: 'in', values: ['linkedin', 'telegram'] },
];

const dashboard: DashboardDto = {
  total: 1,
  statuses: [{ status: 'found', count: 1 }],
  funnel: { applied: 0, interview: 0, offer: 0 },
  sources: [{ sourceCode: 'linkedin', total: 1, applied: 0, interview: 0 }],
  rejectReasons: [],
  activity: [{ date: 0, found: 1, applied: 0 }],
  waiting: [],
  waitingTotal: 0,
};

describe('DashboardController', () => {
  let app: INestApplication;

  const serviceMock = {
    search: jest.fn(),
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

  describe('POST /api/dashboard/search', () => {
    it('returns the statistics of the user', async () => {
      serviceMock.search.mockResolvedValue(dashboard);

      const response = await request(app.getHttpServer())
        .post(SEARCH_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ filters, timeZone: 'Europe/Berlin' })
        .expect(HttpStatus.OK);

      expect(response.body).toEqual(dashboard);
      expect(serviceMock.search).toHaveBeenCalledWith(USER_ID, {
        filters,
        timeZone: 'Europe/Berlin',
      });
    });

    it('works without filters and counts in UTC', async () => {
      serviceMock.search.mockResolvedValue(dashboard);

      await request(app.getHttpServer())
        .post(SEARCH_URL)
        .set('Authorization', AUTHORIZATION)
        .send({})
        .expect(HttpStatus.OK);

      expect(serviceMock.search).toHaveBeenCalledWith(USER_ID, { filters: [], timeZone: 'UTC' });
    });

    it('returns 400 for a filter of an unknown type', async () => {
      await request(app.getHttpServer())
        .post(SEARCH_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ filters: [{ field: 'createdAt', type: 'after', from: '2026-12-01' }] })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.search).not.toHaveBeenCalled();
    });

    it.each(['Mars/Olympus', '', null])('returns 400 for the time zone %p', async (timeZone) => {
      await request(app.getHttpServer())
        .post(SEARCH_URL)
        .set('Authorization', AUTHORIZATION)
        .send({ filters: [], timeZone })
        .expect(HttpStatus.BAD_REQUEST);

      expect(serviceMock.search).not.toHaveBeenCalled();
    });

    it('returns 401 without the access token', async () => {
      await request(app.getHttpServer())
        .post(SEARCH_URL)
        .send({ filters: [] })
        .expect(HttpStatus.UNAUTHORIZED);

      expect(serviceMock.search).not.toHaveBeenCalled();
    });
  });
});
