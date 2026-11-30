import { http, ApiError } from "@/shared/api/http-client";

export interface OrderItem {
  sku: string;
  productName: string;
  productDescription: string;
  productMainImageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
}

export interface DeliveryStatus {
  id?: string;
  status?: string;
  nextTransitionAt?: string | null;
}

export interface OrderStatus {
  id: string;
  code: string;
  status: string;
  subtotalCents: number;
  baseFeeCents: number;
  shippingFeeCents: number;
  totalCents: number;
  currency: string;
  customerFullName: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingRegion: string;
  unavailableSkus: string[];
  reservationExpiresAt: string | null;
  inventoryDeductedAt: string | null;
  guestAccessExpiresAt: string | null;
  items: OrderItem[];
  attempts: unknown[];
  delivery: DeliveryStatus | null;
}

export interface UserOrderSummary {
  id: string;
  code: string;
  status: string;
  subtotalCents: number;
  currency: string;
  unavailableSkus: string[];
  reservationExpiresAt: string | null;
  inventoryDeductedAt: string | null;
  itemCount: number;
  createdAt: string;
}

export async function getOrderStatus(orderId: string): Promise<OrderStatus> {
  const response = await http.get<OrderStatus>(
    `/orders/${encodeURIComponent(orderId)}`,
  );
  return response.data;
}

export async function listUserOrders(): Promise<UserOrderSummary[]> {
  const response = await http.get<{ orders: UserOrderSummary[] }>("/orders");
  return response.data.orders ?? [];
}

export interface PaymentVerificationResult {
  processed: boolean;
  reason: string | null;
}

export async function verifyPayment(
  orderId: string,
  attemptNumber: number,
): Promise<PaymentVerificationResult> {
  const response = await http.post<PaymentVerificationResult>(
    `/orders/${encodeURIComponent(orderId)}/attempts/${attemptNumber}/verify`,
    {},
  );
  return response.data;
}

export async function getGuestOrder(token: string): Promise<OrderStatus> {
  const response = await http.get<OrderStatus>(
    `/guest-orders/${encodeURIComponent(token)}`,
  );
  return response.data;
}

export function toOrderErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "No se pudo consultar la compra.";
}
