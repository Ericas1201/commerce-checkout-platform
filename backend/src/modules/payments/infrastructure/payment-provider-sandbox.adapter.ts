import { createHash, timingSafeEqual } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaymentGatewayPort,
  PaymentProviderTransactionQueryResult,
  PaymentProviderWebhookEvent,
  PaymentProviderWidgetParameters,
} from '../application/ports/payment-gateway.port';

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function canonicalize(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize).join('');
  }
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>)
      .map(canonicalize)
      .join('');
  }
  return String(value);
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
  private readonly redirectUrl: string;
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
    this.redirectUrl = this.configService.get<string>(
      'PAYMENT_PROVIDER_REDIRECT_URL',
      'http://localhost:5173/checkout/result',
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

  createWidgetParameters(input: {
    reference: string;
    amountInCents: number;
    currency: 'COP';
  }): PaymentProviderWidgetParameters {
    const integrity = sha256(
      `${input.reference}${input.amountInCents}${input.currency}${this.integritySecret}`,
    );

    return {
      publicKey: this.publicKey,
      currency: 'COP',
      amountInCents: input.amountInCents,
      reference: input.reference,
      signature: { integrity },
      redirectUrl: this.redirectUrl,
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
      const data = payload.data;
      const expected = sha256(
        `${canonicalize(data)}${timestamp}${this.eventsSecret}`,
      );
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
        transaction?: Record<string, unknown>;
      };
      const transaction = body.transaction ?? {};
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
