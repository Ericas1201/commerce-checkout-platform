import { createHash, timingSafeEqual } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaymentGatewayPort,
  PaymentProviderCardTokenResult,
  PaymentProviderClientConfig,
  PaymentProviderEventStatus,
  PaymentProviderTransactionInput,
  PaymentProviderTransactionQueryResult,
  PaymentProviderTransactionResult,
  PaymentProviderWebhookEvent,
} from '../application/ports/payment-gateway.port';

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function getByPath(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    return (current as Record<string, unknown>)[key];
  }, source);
}

function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(canonicalize).join('');
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>)
      .map(canonicalize)
      .join('');
  }
  return String(value);
}

function canonicalizeByProperties(
  payload: Record<string, unknown>,
  properties: string[],
): string {
  return properties
    .map((property) => {
      const value = getByPath(payload, property);
      if (value === null || value === undefined) return '';
      if (typeof value === 'object') return JSON.stringify(value);
      return String(value);
    })
    .join('');
}

function assertAllowedStatus(
  status: string,
): status is PaymentProviderEventStatus {
  return ['PENDING', 'APPROVED', 'DECLINED', 'ERROR', 'VOIDED'].includes(status);
}

function safeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) {
    return false;
  }
  return timingSafeEqual(bufferA, bufferB);
}

@Injectable()
export class PaymentProviderSandboxAdapter implements PaymentGatewayPort {
  private readonly publicKey: string;
  private readonly integritySecret: string;
  private readonly eventsSecret: string;
  private readonly apiBaseUrl: string;
  private readonly privateKey: string;

  constructor(private readonly configService: ConfigService) {
    this.publicKey = this.configService.get<string>(
      'PAYMENT_PROVIDER_PUBLIC_KEY',
      'pub_stagtest_test',
    );
    this.integritySecret = this.configService.get<string>(
      'PAYMENT_PROVIDER_INTEGRITY_SECRET',
      'stagtest_integrity_test',
    );
    this.eventsSecret = this.configService.get<string>(
      'PAYMENT_PROVIDER_EVENTS_SECRET',
      'stagtest_events_test',
    );
    this.apiBaseUrl = this.configService.get<string>(
      'PAYMENT_PROVIDER_API_BASE_URL',
      'https://api-sandbox.co.uat.wompi.dev/v1',
    );
    this.privateKey = this.configService.get<string>(
      'PAYMENT_PROVIDER_PRIVATE_KEY',
      'prv_stagtest_test',
    );
  }

  async getClientPaymentConfig(): Promise<PaymentProviderClientConfig> {
    const [merchantResponse, tokenizationResponse] = await Promise.all([
      fetch(`${this.apiBaseUrl}/merchants/${this.publicKey}`, {
        headers: { Accept: 'application/json' },
      }),
      fetch(`${this.apiBaseUrl}/tokens/keys/tokenization`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.privateKey}`,
        },
      }),
    ]);

    if (!merchantResponse.ok || !tokenizationResponse.ok) {
      throw new Error('No se pudo obtener la configuración de pagos');
    }

    const merchantBody = (await merchantResponse.json()) as {
      data?: {
        presigned_acceptance?: {
          acceptance_token?: string;
          permalink?: string;
        };
        presigned_personal_data_auth?: {
          acceptance_token?: string;
          permalink?: string;
        };
      };
    };
    const tokenizationBody = (await tokenizationResponse.json()) as {
      data?: { public_key?: string; publicKey?: string };
    };

    const acceptanceToken =
      merchantBody.data?.presigned_acceptance?.acceptance_token;
    const acceptanceTokenPermalink =
      merchantBody.data?.presigned_acceptance?.permalink;
    const acceptPersonalAuth =
      merchantBody.data?.presigned_personal_data_auth?.acceptance_token;
    const personalDataAuthPermalink =
      merchantBody.data?.presigned_personal_data_auth?.permalink;
    const tokenizationPublicKey =
      tokenizationBody.data?.public_key ?? tokenizationBody.data?.publicKey;

    if (
      !acceptanceToken ||
      !acceptPersonalAuth ||
      !acceptanceTokenPermalink ||
      !personalDataAuthPermalink ||
      !tokenizationPublicKey
    ) {
      throw new Error('Configuración de pagos incompleta');
    }

    return {
      publicKey: this.publicKey,
      tokenizationPublicKey,
      acceptance: {
        acceptanceToken,
        acceptPersonalAuth,
        acceptanceTokenPermalink,
        personalDataAuthPermalink,
      },
    };
  }

  async tokenizeCard(input: {
    encryptedPayload: string;
  }): Promise<PaymentProviderCardTokenResult> {
    const response = await fetch(`${this.apiBaseUrl}/tokens/cards`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.publicKey}`,
      },
      body: JSON.stringify({ payload: input.encryptedPayload }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      data?: {
        id?: string;
        brand?: string;
        last_four?: string;
      };
      error?: { reason?: string; messages?: Record<string, unknown> };
    };

    if (!response.ok || !body.data?.id) {
      throw new Error(
        body.error?.reason ??
          (body.error?.messages
            ? JSON.stringify(body.error.messages)
            : 'No se pudo tokenizar la tarjeta'),
      );
    }

    return {
      cardToken: body.data.id,
      brand: body.data.brand,
      lastFour: body.data.last_four,
    };
  }

  async createCardTransaction(
    input: PaymentProviderTransactionInput,
  ): Promise<PaymentProviderTransactionResult> {
    const integrity = sha256(
      `${input.reference}${input.amountInCents}${input.currency}${this.integritySecret}`,
    );

    const response = await fetch(`${this.apiBaseUrl}/transactions`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.privateKey}`,
      },
      body: JSON.stringify({
        acceptance_token: input.acceptanceToken,
        accept_personal_auth: input.acceptPersonalAuth,
        amount_in_cents: input.amountInCents,
        currency: input.currency,
        customer_email: input.customerEmail,
        reference: input.reference,
        signature: integrity,
        payment_method: {
          type: 'CARD',
          token: input.cardToken,
          installments: input.installments,
        },
      }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      data?: Record<string, unknown>;
      error?: { reason?: string; messages?: Record<string, unknown> };
    };
    const transaction = (body.data ?? {}) as Record<string, unknown>;

    if (!response.ok || !transaction.id) {
      throw new Error(
        body.error?.reason ??
          (body.error?.messages
            ? JSON.stringify(body.error.messages)
            : `No se pudo crear la transacción en la pasarela (HTTP ${response.status})`),
      );
    }

    const status = String(transaction.status ?? 'PENDING').toUpperCase();
    return {
      transactionId: String(transaction.id),
      reference: String(transaction.reference ?? input.reference),
      status: assertAllowedStatus(status) ? status : 'PENDING',
      statusMessage:
        String(transaction.status_message ?? '') || undefined,
      brand:
        String(
          (
            (transaction.payment_method as Record<string, unknown> | undefined)
              ?.extra as Record<string, unknown> | undefined
          )?.['name'] ?? '',
        ) || undefined,
      lastFour:
        String(
          (
            (transaction.payment_method as Record<string, unknown> | undefined)
              ?.extra as Record<string, unknown> | undefined
          )?.['last_four'] ?? '',
        ) || undefined,
      processorResponseCode:
        String(
          (
            (transaction.payment_method as Record<string, unknown> | undefined)
              ?.extra as Record<string, unknown> | undefined
          )?.['processor_response_code'] ?? '',
        ) || undefined,
    };
  }

  verifyWebhookSignature(
    rawBody: string,
    checksum: string | undefined,
    timestamp: string | undefined,
  ): boolean {
    if (!checksum || !timestamp) {
      return false;
    }

    try {
      const payload = JSON.parse(rawBody) as Record<string, unknown>;
      const signature = (payload.signature ?? {}) as Record<string, unknown>;
      const properties = Array.isArray(signature.properties)
        ? (signature.properties.filter((p) => typeof p === 'string') as string[])
        : [];
      const canonical =
        properties.length > 0
          ? canonicalizeByProperties(payload, properties)
          : canonicalize(payload.data);
      const expected = sha256(`${canonical}${timestamp}${this.eventsSecret}`);
      return safeEqual(expected, checksum);
    } catch {
      return false;
    }
  }

  parseWebhookEvent(
    payload: Record<string, unknown>,
  ): PaymentProviderWebhookEvent | null {
    const data = (payload.data ?? {}) as Record<string, unknown>;
    const transaction = (data.transaction ?? data) as Record<string, unknown>;

    const reference = String(transaction.reference ?? '').trim();
    const rawStatus = String(transaction.status ?? '').toUpperCase();
    const amountInCents = Number(transaction.amount_in_cents ?? 0);
    const timestamp = Number(payload.timestamp ?? Date.now());

    const allowedStatuses = [
      'PENDING',
      'APPROVED',
      'DECLINED',
      'ERROR',
      'VOIDED',
    ];

    if (
      !reference ||
      !allowedStatuses.includes(rawStatus) ||
      !Number.isFinite(amountInCents) ||
      amountInCents <= 0
    ) {
      return null;
    }

    return {
      status: rawStatus as PaymentProviderWebhookEvent['status'],
      reference,
      transactionId: String(transaction.id ?? '') || undefined,
      amountInCents,
      currency: 'COP',
      timestamp,
      raw: payload,
    };
  }

  async getTransactionStatus(
    transactionIdOrReference: string,
  ): Promise<PaymentProviderTransactionQueryResult> {
    try {
      const response = await fetch(
        `${this.apiBaseUrl}/transactions/${encodeURIComponent(
          transactionIdOrReference,
        )}`,
        {
          headers: {
            Authorization: `Bearer ${this.privateKey}`,
            Accept: 'application/json',
          },
        },
      );

      if (!response.ok) {
        return { status: 'NOT_FOUND' };
      }

      const body = (await response.json()) as {
        data?: Record<string, unknown>;
        transaction?: Record<string, unknown>;
      };
      const transaction = body.data ?? body.transaction ?? {};
      const status = String(transaction.status ?? '').toUpperCase();

      const allowedStatuses = [
        'PENDING',
        'APPROVED',
        'DECLINED',
        'ERROR',
        'VOIDED',
      ];

      return {
        status: allowedStatuses.includes(status)
          ? (status as PaymentProviderTransactionQueryResult['status'])
          : 'NOT_FOUND',
        reference: String(transaction.reference ?? '') || undefined,
        transactionId: String(transaction.id ?? '') || undefined,
      };
    } catch {
      return { status: 'NOT_FOUND' };
    }
  }
}
