import { http, ApiError } from "@/shared/api/http-client";

export interface CheckoutQuoteItem {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  referencePriceCents: number;
  priceChanged: boolean;
  availableUnits: number;
  isAvailable: boolean;
  subtotalCents: number;
}

export interface CheckoutQuote {
  items: CheckoutQuoteItem[];
  subtotalCents: number;
  baseFeeCents: number;
  shippingFeeCents: number;
  totalCents: number;
  priceChanged: boolean;
  blockedSkus: string[];
  canCheckout: boolean;
}

export interface CreateOrderInput {
  customerFullName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingRegion: string;
  shippingNotes?: string;
  confirmPrice: boolean;
}

export interface CreateOrderResult {
  order: {
    id: string;
    code: string;
    status: string;
  };
  guestOrderToken: string | null;
  quote: CheckoutQuote;
}

export interface PaymentClientConfig {
  publicKey: string;
  tokenizationPublicKey: string;
  acceptance: {
    acceptanceToken: string;
    acceptPersonalAuth: string;
    acceptanceTokenPermalink: string;
    personalDataAuthPermalink: string;
  };
}

export interface CreateCardPaymentInput {
  orderId: string;
  encryptedCardPayload: string;
  acceptanceToken: string;
  acceptPersonalAuth: string;
  installments: number;
}

export interface CardPaymentResult {
  transactionId: string;
  attemptNumber: number;
  reference: string;
  status: string;
  providerTransactionId?: string;
}

export async function createCheckoutQuote(): Promise<CheckoutQuote> {
  const response = await http.post<CheckoutQuote>("/checkout/quotes", {});
  return response.data;
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  const response = await http.post<CreateOrderResult>(
    "/checkout/orders",
    input,
  );
  return response.data;
}

export async function getPaymentClientConfig(): Promise<PaymentClientConfig> {
  const response = await http.get<PaymentClientConfig>(
    "/payments/client-config",
  );
  return response.data;
}

export async function createCardPayment(
  input: CreateCardPaymentInput,
): Promise<CardPaymentResult> {
  const response = await http.post<CardPaymentResult>(
    "/payments/transactions",
    input,
  );
  return response.data;
}

export function toCheckoutErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "No se pudo procesar el checkout.";
}
