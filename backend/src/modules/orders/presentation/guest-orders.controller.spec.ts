import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../app.setup';
import { unauthorized } from '../../../shared/errors/app-error';
import { ok } from '../../../shared/result/result';
import { GetGuestOrderByTokenUseCase } from '../application/services/get-guest-order-by-token.use-case';
import { GuestOrdersController } from './controllers/guest-orders.controller';

describe('GuestOrdersController HTTP', () => {
  let app: INestApplication;
  let useCase: { execute: jest.Mock };

  beforeEach(async () => {
    useCase = {
      execute: jest
        .fn()
        .mockResolvedValue(ok({ id: 'order-1', status: 'PENDING_PAYMENT' })),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [GuestOrdersController],
      providers: [{ provide: GetGuestOrderByTokenUseCase, useValue: useCase }],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/guest-orders/:token devuelve 200 para token válido', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/guest-orders/token-valido')
      .expect(200);

    expect(res.body.status).toBe('PENDING_PAYMENT');
    expect(useCase.execute).toHaveBeenCalledWith('token-valido');
  });

  it('GET /api/guest-orders/:token responde 401 para token inválido', async () => {
    useCase.execute.mockResolvedValueOnce({
      ok: false,
      error: unauthorized('INVALID_GUEST_ORDER_TOKEN', 'Token inválido'),
    });

    const res = await request(app.getHttpServer())
      .get('/api/guest-orders/token-invalido')
      .expect(401);

    expect(res.body.code).toBe('INVALID_GUEST_ORDER_TOKEN');
  });
});
