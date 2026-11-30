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
  paymentAttempt: {
    id: string;
    attemptNumber: number;
    reference: string;
    status: string;
    widgetParameters?: Record<string, unknown>;
  };
  guestOrderToken: string | null;
  quote: CheckoutQuote;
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

export function toCheckoutErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "No se pudo procesar el checkout.";
}
