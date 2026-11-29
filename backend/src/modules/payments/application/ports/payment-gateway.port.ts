export interface WompiWidgetParameters {
  publicKey: string;
  currency: 'COP';
  amountInCents: number;
  reference: string;
  signature: { integrity: string };
  redirectUrl: string;
}

export type WompiEventStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR' | 'VOIDED';

export interface WompiWebhookEvent {
  status: WompiEventStatus;
  reference: string;
  transactionId?: string;
  amountInCents: number;
  currency: 'COP';
  timestamp: number;
  raw: Record<string, unknown>;
}

export interface WompiTransactionQueryResult {
  status: WompiEventStatus | 'NOT_FOUND';
  reference?: string;
  transactionId?: string;
}

export const PAYMENT_GATEWAY_PORT = Symbol('PAYMENT_GATEWAY_PORT');

export interface PaymentGatewayPort {
  createWidgetParameters(input: {
    reference: string;
    amountInCents: number;
    currency: 'COP';
  }): WompiWidgetParameters;

  verifyWebhookSignature(
    rawBody: string,
    checksum: string | undefined,
    timestamp: string | undefined,
  ): boolean;

  parseWebhookEvent(payload: Record<string, unknown>): WompiWebhookEvent | null;

  getTransactionStatus(
    transactionIdOrReference: string,
  ): Promise<WompiTransactionQueryResult>;
}
