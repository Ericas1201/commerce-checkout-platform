import { ClockPort } from '../../../../shared/time/clock.port';
import { ok } from '../../../../shared/result/result';
import { PaymentGatewayPort } from '../ports/payment-gateway.port';
import { WebhookReceiptRepositoryPort } from '../ports/webhook-receipt-repository.port';
import { PaymentTransactionRepositoryPort } from '../ports/payment-transaction-repository.port';
import { PaymentTransaction } from '../../domain/payment-transaction';
import { ProcessPaymentResultUseCase } from './process-payment-result.use-case';
import { ProcessPaymentProviderWebhookUseCase } from './process-payment-provider-webhook.use-case';

describe('ProcessPaymentProviderWebhookUseCase', () => {
  let gateway: jest.Mocked<PaymentGatewayPort>;
  let receiptRepo: jest.Mocked<WebhookReceiptRepositoryPort>;
  let txRepo: jest.Mocked<PaymentTransactionRepositoryPort>;
  let processor: jest.Mocked<Pick<ProcessPaymentResultUseCase, 'execute'>>;
  let clock: ClockPort;
  const now = new Date('2026-11-29T12:10:00.000Z');

  const payload = {
    data: {
      transaction: {
        id: 'payment-provider-tx-1',
        reference: 'ORD-20261129-0001-1-1',
        status: 'APPROVED',
        amount_in_cents: 100000,
        currency: 'COP',
      },
    },
    timestamp: 1764420000,
  };

  beforeEach(() => {
    clock = { now: () => now };

    gateway = {
      getClientPaymentConfig: jest.fn(),
      tokenizeCard: jest.fn(),
      createCardTransaction: jest.fn(),
      verifyWebhookSignature: jest.fn().mockReturnValue(true),
      parseWebhookEvent: jest.fn().mockReturnValue({
        status: 'APPROVED',
        reference: 'ORD-20261129-0001-1-1',
        transactionId: 'payment-provider-tx-1',
        amountInCents: 100000,
        currency: 'COP',
        timestamp: 1764420000,
        raw: payload,
      }),
      getTransactionStatus: jest.fn(),
    };

    receiptRepo = {
      existsByDedupKey: jest.fn().mockResolvedValue(false),
      save: jest.fn().mockImplementation(async (r) => r),
    };

    txRepo = {
      findById: jest.fn(),
      findByOrderAndAttempt: jest.fn(),
      findByOrderId: jest.fn(),
      findPendingByOrder: jest.fn(),
      findByReference: jest.fn().mockResolvedValue(
        new PaymentTransaction({
          id: 'tx-1',
          orderId: 'order-1',
          attemptNumber: 1,
          reference: 'ORD-20261129-0001-1-1',
          amountCents: 100000,
          status: 'PENDING',
        }),
      ),
      findByPaymentProviderTransactionId: jest.fn(),
      countByOrder: jest.fn(),
      save: jest.fn(),
    };

    processor = {
      execute: jest
        .fn()
        .mockResolvedValue(ok({ processed: true, reason: 'PROCESSED' })),
    };
  });

  function buildUseCase() {
    return new ProcessPaymentProviderWebhookUseCase(
      gateway,
      receiptRepo,
      txRepo,
      processor as unknown as ProcessPaymentResultUseCase,
      clock,
    );
  }

  const input = {
    rawBody: JSON.stringify(payload),
    checksum: 'valid-checksum',
    timestamp: '1764420000',
    payload,
  };

  it('rechaza webhook con firma inválida (401) sin guardar recibo ni procesar', async () => {
    gateway.verifyWebhookSignature.mockReturnValue(false);

    const result = await buildUseCase().execute(input);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INVALID_WEBHOOK');
      expect(result.error.statusCode).toBe(401);
    }
    expect(receiptRepo.save).not.toHaveBeenCalled();
    expect(processor.execute).not.toHaveBeenCalled();
  });

  it('retorna 200 sin efectos para webhook duplicado', async () => {
    receiptRepo.existsByDedupKey.mockResolvedValue(true);

    const result = await buildUseCase().execute(input);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.reason).toBe('DUPLICATE');
    expect(processor.execute).not.toHaveBeenCalled();
  });

  it('registra recibo y retorna 200 para referencia desconocida', async () => {
    txRepo.findByReference.mockResolvedValue(null);

    const result = await buildUseCase().execute(input);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.reason).toBe('UNKNOWN_REFERENCE');
    expect(receiptRepo.save).toHaveBeenCalled();
    expect(processor.execute).not.toHaveBeenCalled();
  });

  it('procesa webhook APPROVED y guarda recibo con dedup_key', async () => {
    const result = await buildUseCase().execute(input);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.processed).toBe(true);
    expect(processor.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: 'ORD-20261129-0001-1-1',
        status: 'APPROVED',
        paymentProviderTransactionId: 'payment-provider-tx-1',
      }),
    );
    expect(receiptRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        dedupKey: 'payment-provider-tx-1:APPROVED:1764420000',
      }),
    );
  });

  it('omite payloads que no se pueden parsear', async () => {
    gateway.parseWebhookEvent.mockReturnValue(null);

    const result = await buildUseCase().execute(input);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.reason).toBe('INVALID_PAYLOAD');
    expect(receiptRepo.save).not.toHaveBeenCalled();
  });
});
