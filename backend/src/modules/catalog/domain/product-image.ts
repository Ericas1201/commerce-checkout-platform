export interface ProductImageProps {
  id: string;
  productId: string;
  url: string;
  sortOrder: number;
  isPrimary: boolean;
}

export class ProductImage {
  readonly id: string;
  readonly productId: string;
  readonly url: string;
  readonly sortOrder: number;
  readonly isPrimary: boolean;

  constructor(props: ProductImageProps) {
    if (!props.url || !props.url.trim()) {
      throw new Error('La URL de la imagen es obligatoria.');
    }
    if (props.sortOrder < 0) {
      throw new Error('El orden de la imagen no puede ser negativo.');
    }

    this.id = props.id;
    this.productId = props.productId;
    this.url = props.url.trim();
    this.sortOrder = props.sortOrder;
    this.isPrimary = Boolean(props.isPrimary);
  }
}
