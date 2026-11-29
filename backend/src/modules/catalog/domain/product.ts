import { ProductImage } from './product-image';
import { Sku } from './sku';

export const MAX_PRODUCT_IMAGES = 5;

export interface ProductProps {
  id: string;
  sku: Sku | string;
  name: string;
  description: string;
  priceCents: number;
  isAvailable: boolean;
  images?: ProductImage[];
  createdAt?: Date;
  updatedAt?: Date;
}

export class Product {
  readonly id: string;
  readonly sku: Sku;
  readonly name: string;
  readonly description: string;
  readonly priceCents: number;
  readonly isAvailable: boolean;
  readonly images: ProductImage[];
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ProductProps) {
    if (!props.name || !props.name.trim()) {
      throw new Error('El nombre del producto es obligatorio.');
    }
    if (!props.description || !props.description.trim()) {
      throw new Error('La descripción del producto es obligatoria.');
    }
    if (!Number.isInteger(props.priceCents) || props.priceCents <= 0) {
      throw new Error(
        'El precio del producto debe ser un entero positivo en centavos.',
      );
    }

    const rawImages = props.images ?? [];
    if (rawImages.length > MAX_PRODUCT_IMAGES) {
      throw new Error(
        `Un producto no puede tener más de ${MAX_PRODUCT_IMAGES} imágenes.`,
      );
    }

    const primaryCount = rawImages.filter((img) => img.isPrimary).length;
    if (primaryCount > 1) {
      throw new Error(
        'Un producto solo puede tener una imagen marcada como principal.',
      );
    }

    this.id = props.id;
    this.sku =
      props.sku instanceof Sku ? props.sku : new Sku(String(props.sku));
    this.name = props.name.trim();
    this.description = props.description.trim();
    this.priceCents = props.priceCents;
    this.isAvailable = Boolean(props.isAvailable);
    this.images = [...rawImages].sort((a, b) => a.sortOrder - b.sortOrder);
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }

  get mainImageUrl(): string | null {
    if (this.images.length === 0) {
      return null;
    }

    const primary = this.images.find((img) => img.isPrimary);
    return primary ? primary.url : this.images[0].url;
  }

  get hasImages(): boolean {
    return this.images.length > 0;
  }
}
