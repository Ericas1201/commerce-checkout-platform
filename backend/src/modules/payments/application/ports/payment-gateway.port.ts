export interface PaymentProviderWidgetParameters {
  publicKey: string;
  currency: 'COP';
  amountInCents: number;
  reference: string;
  signature: { integrity: string };
  redirectUrl: string;
}

export type PaymentProviderEventStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR' | 'VOIDED';

export interface PaymentProviderWebhookEvent {
  status: PaymentProviderEventStatus;
  reference: string;
  transactionId?: string;
  amountInCents: number;
  currency: 'COP';
  timestamp: number;
  raw: Record<string, unknown>;
}

export interface PaymentProviderTransactionQueryResult {
  status: PaymentProviderEventStatus | 'NOT_FOUND';
  reference?: string;
  transactionId?: string;
}

export const PAYMENT_GATEWAY_PORT = Symbol('PAYMENT_GATEWAY_PORT');

export interface PaymentGatewayPort {
  createWidgetParameters(input: {
    reference: string;
    amountInCents: number;
    currency: 'COP';
  }): PaymentProviderWidgetParameters;

  verifyWebhookSignature(
    rawBody: string,
    checksum: string | undefined,
    timestamp: string | undefined,
  ): boolean;

  parseWebhookEvent(
    payload: Record<string, unknown>,
  ): PaymentProviderWebhookEvent | null;

  getTransactionStatus(
    transactionIdOrReference: string,
  ): Promise<PaymentProviderTransactionQueryResult>;
}
