import { http } from "@/shared/api/http-client";

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  availableUnits: number;
  isAvailable: boolean;
  mainImageUrl: string | null;
}

export interface ProductImage {
  id: string;
  url: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductDetail extends CatalogProduct {
  images: ProductImage[];
}

export async function listCatalogProducts(): Promise<CatalogProduct[]> {
  const response = await http.get<{ items: CatalogProduct[] }>(
    "/catalog/products",
  );
  return response.data.items ?? [];
}

export async function getProductDetail(sku: string): Promise<ProductDetail> {
  const response = await http.get<ProductDetail>(
    `/catalog/products/${encodeURIComponent(sku)}`,
  );
  return response.data;
}

export function formatCop(cents: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
