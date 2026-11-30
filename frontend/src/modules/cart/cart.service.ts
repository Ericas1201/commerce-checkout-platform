import { http, ApiError } from "@/shared/api/http-client";
import { ensureGuestSession } from "@/modules/identity/identity.service";

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  productMainImageUrl: string | null;
  quantity: number;
  currentUnitPriceCents: number;
  referencePriceCents: number;
  priceChanged: boolean;
  availableUnits: number;
  isAvailable: boolean;
  subtotalCents: number;
}

export interface CartSummary {
  id: string;
  status: "ACTIVE" | "CHECKOUT" | "REPLACED";
  ownerType: "USER" | "GUEST";
  ownerId: string;
  items: CartItem[];
  totalItems: number;
  subtotalCents: number;
  totalCents: number;
  hasShippingCost: boolean;
  hasBaseCharges: boolean;
}

export interface AddCartItemInput {
  productId?: string;
  sku?: string;
  quantity: number;
}

export async function getCart(): Promise<CartSummary> {
  await ensureGuestSession();
  const response = await http.get<CartSummary>("/cart");
  return response.data;
}

export async function addCartItem(
  input: AddCartItemInput,
): Promise<CartSummary> {
  await ensureGuestSession();
  const response = await http.post<CartSummary>("/cart/items", input);
  return response.data;
}

export async function updateCartItemQuantity(
  productId: string,
  quantity: number,
): Promise<CartSummary> {
  const response = await http.patch<CartSummary>(
    `/cart/items/${encodeURIComponent(productId)}`,
    {
      quantity,
    },
  );
  return response.data;
}

export async function removeCartItem(productId: string): Promise<CartSummary> {
  const response = await http.delete<CartSummary>(
    `/cart/items/${encodeURIComponent(productId)}`,
  );
  return response.data;
}

export function toCartErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "No se pudo actualizar el carrito.";
}
