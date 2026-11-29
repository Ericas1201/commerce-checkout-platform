import { createHash } from 'crypto';
import { DataSource } from 'typeorm';
import { ProductImageEntity } from '../../../modules/catalog/infrastructure/persistence/product-image.entity';
import { ProductEntity } from '../../../modules/catalog/infrastructure/persistence/product.entity';
import { MAX_PRODUCT_IMAGES } from '../../../modules/catalog/domain/product';
import { Sku } from '../../../modules/catalog/domain/sku';
import { InventoryEntity } from '../../../modules/inventory/infrastructure/persistence/inventory.entity';

export interface DummyJsonProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  sku?: string;
  stock?: number;
  images?: string[];
  thumbnail?: string;
}

export interface DummyJsonResponse {
  products: DummyJsonProduct[];
}

export const OFFLINE_FALLBACK_PRODUCTS: DummyJsonProduct[] = Array.from(
  { length: 30 },
  (_, index) => {
    const id = index + 1;
    const isNoImage = id === 30;
    const isMultiImage = id <= 5;
    const images = isNoImage
      ? []
      : isMultiImage
        ? [
            `https://cdn.dummyjson.com/products/${id}/1.jpg`,
            `https://cdn.dummyjson.com/products/${id}/2.jpg`,
            `https://cdn.dummyjson.com/products/${id}/3.jpg`,
          ]
        : [`https://cdn.dummyjson.com/products/${id}/1.jpg`];

    return {
      id,
      title: `Producto DummyJSON ${id}`,
      description: `Descripción detallada del producto ${id} para pruebas del catálogo.`,
      price: 15 + id * 5,
      stock: id === 29 ? 0 : 10 + (id % 15),
      images,
    };
  },
);

export function deterministicUuid(namespace: string, key: string): string {
  const hash = createHash('sha256').update(`${namespace}:${key}`).digest('hex');

  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

export function generateDeterministicSku(item: DummyJsonProduct): string {
  const paddedId = String(item.id).padStart(4, '0');
  const rawSlug = (item.sku || item.title || 'PROD')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);

  const candidate = `DJ-${paddedId}-${rawSlug || 'ITEM'}`
    .slice(0, 32)
    .replace(/-+$/g, '');
  return new Sku(candidate).value;
}

export function generateDeterministicStock(
  item: DummyJsonProduct,
  index: number,
): number {
  if (
    typeof item.stock === 'number' &&
    Number.isInteger(item.stock) &&
    item.stock >= 0
  ) {
    return item.stock;
  }
  return 5 + ((item.id * 7 + index) % 25);
}

export function normalizeProductImages(
  item: DummyJsonProduct,
  index: number,
  totalCount: number,
): string[] {
  // Garantiza que el último producto quede sin imágenes para validar el fallback visual
  if (index === totalCount - 1) {
    return [];
  }

  const rawUrls = (
    item.images && item.images.length > 0
      ? item.images
      : item.thumbnail
        ? [item.thumbnail]
        : []
  )
    .map((u) => u?.trim())
    .filter((u): u is string => Boolean(u));

  // Garantiza que el primer producto tenga múltiples imágenes (al menos 2 y máximo 5)
  if (index === 0 && rawUrls.length < 2) {
    const base =
      rawUrls[0] ?? `https://cdn.dummyjson.com/products/${item.id}/1.jpg`;
    return [base, `${base}?v=2`, `${base}?v=3`].slice(0, MAX_PRODUCT_IMAGES);
  }

  return rawUrls.slice(0, MAX_PRODUCT_IMAGES);
}

export async function fetchDummyJsonProducts(
  url: string,
  fetcher: typeof fetch = global.fetch,
): Promise<DummyJsonProduct[]> {
  try {
    if (typeof fetcher !== 'function') {
      return OFFLINE_FALLBACK_PRODUCTS;
    }
    const response = await fetcher(url);
    if (!response.ok) {
      return OFFLINE_FALLBACK_PRODUCTS;
    }
    const data = (await response.json()) as DummyJsonResponse;
    if (!data || !Array.isArray(data.products) || data.products.length === 0) {
      return OFFLINE_FALLBACK_PRODUCTS;
    }
    return data.products.slice(0, 30);
  } catch {
    return OFFLINE_FALLBACK_PRODUCTS;
  }
}

export interface SeedCatalogOptions {
  dataSource: DataSource;
  seedUrl?: string;
  priceMultiplierCop?: number;
  productsOverride?: DummyJsonProduct[];
}

export interface SeedCatalogResult {
  totalProcessed: number;
  multiImageProducts: number;
  noImageProducts: number;
}

export async function seedCatalogAndInventory(
  options: SeedCatalogOptions,
): Promise<SeedCatalogResult> {
  const seedUrl =
    options.seedUrl ??
    process.env.SEED_PRODUCTS_URL ??
    'https://dummyjson.com/products?limit=30';
  const multiplier =
    options.priceMultiplierCop ??
    Number(process.env.SEED_PRICE_MULTIPLIER_COP ?? 400000);

  const rawProducts =
    options.productsOverride ?? (await fetchDummyJsonProducts(seedUrl));

  const productRepo = options.dataSource.getRepository(ProductEntity);
  const imageRepo = options.dataSource.getRepository(ProductImageEntity);
  const inventoryRepo = options.dataSource.getRepository(InventoryEntity);

  let multiImageProducts = 0;
  let noImageProducts = 0;

  for (let i = 0; i < rawProducts.length; i++) {
    const raw = rawProducts[i];
    const sku = generateDeterministicSku(raw);
    const stock = generateDeterministicStock(raw, i);
    const priceCents = Math.max(
      100,
      Math.round((raw.price || 10) * multiplier),
    );
    const imageUrls = normalizeProductImages(raw, i, rawProducts.length);

    if (imageUrls.length > 1) {
      multiImageProducts += 1;
    }
    if (imageUrls.length === 0) {
      noImageProducts += 1;
    }

    const existingProduct = await productRepo.findOne({ where: { sku } });
    const productId =
      existingProduct?.id ?? deterministicUuid('catalog-product', sku);

    const productEntity = new ProductEntity();
    productEntity.id = productId;
    productEntity.sku = sku;
    productEntity.name = (raw.title || `Producto ${raw.id}`).trim();
    productEntity.description = (
      raw.description || `Descripción del producto ${sku}`
    ).trim();
    productEntity.priceCents = priceCents;
    productEntity.isAvailable = stock > 0;

    await productRepo.save(productEntity);

    // Reemplazar galería de forma idempotente (máximo 5 imágenes, primera es principal)
    await imageRepo.delete({ productId });

    if (imageUrls.length > 0) {
      const imageEntities = imageUrls.map((url, sortOrder) => {
        const img = new ProductImageEntity();
        img.id = deterministicUuid('catalog-image', `${sku}:${sortOrder}`);
        img.productId = productId;
        img.url = url;
        img.sortOrder = sortOrder;
        img.isPrimary = sortOrder === 0;
        return img;
      });
      await imageRepo.save(imageEntities);
    }

    // Upsert idempotente de inventario sin pisar reservas vigentes
    const existingInventory = await inventoryRepo.findOne({
      where: { productId },
    });

    if (existingInventory) {
      const safeOnHand = Math.max(stock, existingInventory.reserved);
      existingInventory.onHand = safeOnHand;
      await inventoryRepo.save(existingInventory);
    } else {
      const inv = new InventoryEntity();
      inv.productId = productId;
      inv.onHand = stock;
      inv.reserved = 0;
      await inventoryRepo.save(inv);
    }
  }

  return {
    totalProcessed: rawProducts.length,
    multiImageProducts,
    noImageProducts,
  };
}
