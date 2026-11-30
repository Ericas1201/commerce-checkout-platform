export interface PaymentProviderAcceptanceToken {
  acceptanceToken: string;
  acceptPersonalAuth: string;
  acceptanceTokenPermalink: string;
  personalDataAuthPermalink: string;
}

export interface PaymentProviderClientConfig {
  publicKey: string;
  tokenizationPublicKey: string;
  acceptance: PaymentProviderAcceptanceToken;
}

export interface PaymentProviderCardTokenResult {
  cardToken: string;
  brand?: string;
  lastFour?: string;
}

export interface PaymentProviderTransactionInput {
  reference: string;
  amountInCents: number;
  currency: 'COP';
  customerEmail: string;
  cardToken: string;
  acceptanceToken: string;
  acceptPersonalAuth: string;
  installments: number;
}

export interface PaymentProviderTransactionResult {
  transactionId: string;
  reference: string;
  status: PaymentProviderEventStatus;
  statusMessage?: string;
  brand?: string;
  lastFour?: string;
  processorResponseCode?: string;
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
  getClientPaymentConfig(): Promise<PaymentProviderClientConfig>;

  tokenizeCard(input: {
    encryptedPayload: string;
  }): Promise<PaymentProviderCardTokenResult>;

  createCardTransaction(
    input: PaymentProviderTransactionInput,
  ): Promise<PaymentProviderTransactionResult>;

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
