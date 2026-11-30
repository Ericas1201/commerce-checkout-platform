import { createHash } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PaymentProviderSandboxAdapter } from './payment-provider-sandbox.adapter';

describe('PaymentProviderSandboxAdapter', () => {
  const configValues: Record<string, string> = {
    PAYMENT_PROVIDER_PUBLIC_KEY: 'pub_test_public_key',
    PAYMENT_PROVIDER_INTEGRITY_SECRET: 'integrity-secret-test',
    PAYMENT_PROVIDER_EVENTS_SECRET: 'events-secret-test',
    PAYMENT_PROVIDER_REDIRECT_URL: 'http://localhost:5173/checkout/result',
    PAYMENT_PROVIDER_API_BASE_URL: 'https://api-sandbox.co.uat.wompi.dev/v1',
    PAYMENT_PROVIDER_PRIVATE_KEY: 'prv_test_private_key',
  };

  const configService = {
    get: jest.fn(
      (key: string, defaultValue?: string) => configValues[key] ?? defaultValue,
    ),
  } as unknown as ConfigService;

  const adapter = new PaymentProviderSandboxAdapter(configService);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('genera parámetros de widget con firma SHA-256 correcta sin exponer secretos', () => {
    const params = adapter.createWidgetParameters({
      reference: 'ORD-20261129-0001-1-1',
      amountInCents: 100000,
      currency: 'COP',
    });

    const expectedSignature = createHash('sha256')
      .update(
        `ORD-20261129-0001-1-1100000COP${configValues.PAYMENT_PROVIDER_INTEGRITY_SECRET}`,
      )
      .digest('hex');

    expect(params).toEqual({
      publicKey: 'pub_test_public_key',
      currency: 'COP',
      amountInCents: 100000,
      reference: 'ORD-20261129-0001-1-1',
      signature: { integrity: expectedSignature },
      redirectUrl: 'http://localhost:5173/checkout/result',
    });

    expect(JSON.stringify(params)).not.toContain(
      configValues.PAYMENT_PROVIDER_INTEGRITY_SECRET,
    );
    expect(JSON.stringify(params)).not.toContain(
      configValues.PAYMENT_PROVIDER_PRIVATE_KEY,
    );
  });

  it('valida checksum de webhook válido e inválido', () => {
    const payload = {
      data: {
        transaction: {
          id: 'tx-123',
          reference: 'ORD-20261129-0001-1-1',
          status: 'APPROVED',
          amount_in_cents: 100000,
          currency: 'COP',
        },
      },
      timestamp: '1764420000',
    };
    const rawBody = JSON.stringify(payload);
    const canonicalData = 'tx-123ORD-20261129-0001-1-1APPROVED100000COP';
    const checksum = createHash('sha256')
      .update(
        `${canonicalData}1764420000${configValues.PAYMENT_PROVIDER_EVENTS_SECRET}`,
      )
      .digest('hex');

    expect(
      adapter.verifyWebhookSignature(rawBody, checksum, '1764420000'),
    ).toBe(true);
    expect(
      adapter.verifyWebhookSignature(rawBody, 'bad-checksum', '1764420000'),
    ).toBe(false);
    expect(adapter.verifyWebhookSignature(rawBody, checksum, undefined)).toBe(
      false,
    );
  });

  it('parsea eventos PaymentProvider con datos anidados y rechaza payloads inválidos', () => {
    const event = adapter.parseWebhookEvent({
      data: {
        transaction: {
          id: 'tx-123',
          reference: 'ORD-20261129-0001-1-1',
          status: 'DECLINED',
          amount_in_cents: 50000,
          currency: 'COP',
        },
      },
      timestamp: 1764420000,
    });

    expect(event).not.toBeNull();
    expect(event?.status).toBe('DECLINED');
    expect(event?.reference).toBe('ORD-20261129-0001-1-1');
    expect(event?.transactionId).toBe('tx-123');
    expect(event?.amountInCents).toBe(50000);

    expect(
      adapter.parseWebhookEvent({
        data: { transaction: { status: 'APPROVED', amount_in_cents: 1 } },
      }),
    ).toBeNull();
  });

  it('consulta directa a PaymentProvider Sandbox con mock HTTP', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        transaction: {
          id: 'tx-123',
          reference: 'ORD-20261129-0001-1-1',
          status: 'APPROVED',
        },
      }),
    } as unknown as Response);

    const status = await adapter.getTransactionStatus('tx-123');

    expect(status.status).toBe('APPROVED');
    expect(status.transactionId).toBe('tx-123');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/transactions/tx-123'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: `Bearer ${configValues.PAYMENT_PROVIDER_PRIVATE_KEY}`,
        }),
      }),
    );
  });

  it('retorna NOT_FOUND si la consulta directa falla', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      json: async () => ({}),
    } as unknown as Response);

    const result = await adapter.getTransactionStatus('no-existe');
    expect(result.status).toBe('NOT_FOUND');
  });
});
