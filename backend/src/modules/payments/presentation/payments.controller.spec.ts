import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../app.setup';
import { unauthorized } from '../../../shared/errors/app-error';
import { CLOCK_PORT } from '../../../shared/time/clock.port';
import { ok } from '../../../shared/result/result';
import { GUEST_SESSION_REPOSITORY_PORT } from '../../identity/application/ports/guest-session-repository.port';
import { PERMISSION_REPOSITORY_PORT } from '../../identity/application/ports/permission-repository.port';
import { TOKEN_SERVICE_PORT } from '../../identity/application/ports/token-service.port';
import { USER_REPOSITORY_PORT } from '../../identity/application/ports/user-repository.port';
import { IdentityType } from '../../identity/domain/identity-permission';
import { UserAccount } from '../../identity/domain/user-account';
import { IDENTITY_PERMISSIONS } from '../../identity/infrastructure/persistence/identity-permission.catalog';
import { JwtPermissionsGuard } from '../../identity/presentation/guards/jwt-permissions.guard';
import { ClosePaymentAttemptUseCase } from '../application/use-cases/close-payment-attempt.use-case';
import { CreateCardPaymentUseCase } from '../application/use-cases/create-card-payment.use-case';
import { ProcessPaymentProviderWebhookUseCase } from '../application/use-cases/process-payment-provider-webhook.use-case';
import { RetryPaymentAttemptUseCase } from '../application/use-cases/retry-payment-attempt.use-case';
import { VerifyPaymentStatusUseCase } from '../application/use-cases/verify-payment-status.use-case';
import { PAYMENT_GATEWAY_PORT } from '../application/ports/payment-gateway.port';
import { PaymentsController } from './controllers/payments.controller';
import { PaymentProviderWebhookController } from './controllers/payment-provider-webhook.controller';

describe('Payments Controllers HTTP (Integration)', () => {
  let app: INestApplication;
  let retryUseCase: { execute: jest.Mock };
  let closeUseCase: { execute: jest.Mock };
  let verifyUseCase: { execute: jest.Mock };
  let webhookUseCase: { execute: jest.Mock };
  let createCardPaymentUseCase: { execute: jest.Mock };

  beforeEach(async () => {
    retryUseCase = {
      execute: jest.fn().mockResolvedValue(
        ok({
          id: 'tx-2',
          orderId: 'order-1',
          attemptNumber: 2,
          reference: 'ORD-20261129-0001-1-2',
          status: 'PENDING',
        }),
      ),
    };
    closeUseCase = {
      execute: jest.fn().mockResolvedValue(ok({ cancelledOrder: false })),
    };
    verifyUseCase = {
      execute: jest
        .fn()
        .mockResolvedValue(ok({ processed: true, reason: 'PROCESSED' })),
    };
    webhookUseCase = {
      execute: jest
        .fn()
        .mockResolvedValue(ok({ processed: false, reason: 'DUPLICATE' })),
    };
    createCardPaymentUseCase = {
      execute: jest.fn().mockResolvedValue(ok({ transactionId: 'tx-1', attemptNumber: 1, reference: 'R-1', status: 'PENDING' })),
    };

    const tokenMapping: Record<
      string,
      { sub: string; tokenType: IdentityType }
    > = {
      'user-token': { sub: 'user-1', tokenType: 'USER' },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController, PaymentProviderWebhookController],
      providers: [
        { provide: RetryPaymentAttemptUseCase, useValue: retryUseCase },
        { provide: ClosePaymentAttemptUseCase, useValue: closeUseCase },
        { provide: VerifyPaymentStatusUseCase, useValue: verifyUseCase },
        { provide: CreateCardPaymentUseCase, useValue: createCardPaymentUseCase },
        {
          provide: PAYMENT_GATEWAY_PORT,
          useValue: {
            getClientPaymentConfig: jest.fn().mockResolvedValue({
              publicKey: 'pub',
              tokenizationPublicKey: 'pem',
              acceptance: { acceptanceToken: 'a', acceptPersonalAuth: 'p', acceptanceTokenPermalink: 'u1', personalDataAuthPermalink: 'u2' },
            }),
          },
        },
        {
          provide: ProcessPaymentProviderWebhookUseCase,
          useValue: webhookUseCase,
        },
        {
          provide: TOKEN_SERVICE_PORT,
          useValue: {
            verifyToken: jest.fn().mockImplementation(async (token: string) => {
              const entry = tokenMapping[token];
              if (!entry) return { ok: false, error: 'INVALID_TOKEN' };
              return {
                ok: true,
                value: {
                  sub: entry.sub,
                  aud: 'commerce-checkout-web',
                  tokenType: entry.tokenType,
                  tokenVersion: 0,
                },
              };
            }),
          },
        },
        {
          provide: USER_REPOSITORY_PORT,
          useValue: {
            findById: async (id: string) =>
              id === 'user-1'
                ? new UserAccount({
                    id,
                    email: 'user1@test.com',
                    passwordHash: 'hash',
                    fullName: 'User One',
                    phone: '1234567',
                  })
                : null,
          },
        },
        {
          provide: GUEST_SESSION_REPOSITORY_PORT,
          useValue: { findById: async () => null },
        },
        {
          provide: PERMISSION_REPOSITORY_PORT,
          useValue: {
            hasPermission: async (type: IdentityType, code: string) =>
              IDENTITY_PERMISSIONS.some(
                (p) => p.identityType === type && p.permissionCode === code,
              ),
          },
        },
        {
          provide: CLOCK_PORT,
          useValue: { now: () => new Date('2026-11-29T12:10:00.000Z') },
        },
        JwtPermissionsGuard,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/orders/:id/attempts está protegido y crea intento 2', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/orders/order-1/attempts')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(res.body.attemptNumber).toBe(2);
    expect(retryUseCase.execute).toHaveBeenCalledWith({
      orderId: 'order-1',
      ownerId: 'user-1',
      ownerType: 'USER',
    });
  });

  it('rechaza attemptNumber inválido con 400', async () => {
    await request(app.getHttpServer())
      .post('/api/orders/order-1/attempts/9/close')
      .set('Authorization', 'Bearer user-token')
      .expect(400);

    expect(closeUseCase.execute).not.toHaveBeenCalled();
  });

  it('POST close y verify funcionan con permisos correspondientes', async () => {
    await request(app.getHttpServer())
      .post('/api/orders/order-1/attempts/1/close')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/orders/order-1/attempts/1/verify')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(closeUseCase.execute).toHaveBeenCalled();
    expect(verifyUseCase.execute).toHaveBeenCalled();
  });

  it('webhook con firma inválida responde 401', async () => {
    webhookUseCase.execute.mockResolvedValueOnce({
      ok: false,
      error: unauthorized('INVALID_WEBHOOK', 'Firma inválida'),
    });

    const res = await request(app.getHttpServer())
      .post('/api/payments/payment_provider/webhook')
      .send({ data: {}, timestamp: 1 })
      .expect(401);

    expect(res.body.code).toBe('INVALID_WEBHOOK');
  });

  it('webhook duplicado responde 200 sin JWT', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/payments/payment_provider/webhook')
      .send({
        data: {
          transaction: {
            id: 'tx-1',
            reference: 'REF-1-1',
            status: 'APPROVED',
            amount_in_cents: 100,
          },
        },
        timestamp: 1764420000,
        signature: { checksum: 'abc', properties: ['id'] },
      })
      .expect(200);

    expect(res.body.reason).toBe('DUPLICATE');
    expect(webhookUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        checksum: 'abc',
        timestamp: '1764420000',
        payload: expect.objectContaining({ timestamp: 1764420000 }),
      }),
    );
  });
});
