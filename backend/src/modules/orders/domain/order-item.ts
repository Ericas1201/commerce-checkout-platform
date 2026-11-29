export interface OrderItemProps {
  id?: string;
  orderId: string;
  productId: string;
  sku: string;
  productName: string;
  productDescription: string;
  productMainImageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export class OrderItem {
  readonly id?: string;
  readonly orderId: string;
  readonly productId: string;
  readonly sku: string;
  readonly productName: string;
  readonly productDescription: string;
  readonly productMainImageUrl: string | null;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: OrderItemProps) {
    if (!Number.isInteger(props.quantity) || props.quantity < 1) {
      throw new Error('La cantidad del ítem de orden debe ser >= 1.');
    }
    if (!Number.isInteger(props.unitPriceCents) || props.unitPriceCents <= 0) {
      throw new Error('El precio unitario debe ser un entero positivo.');
    }

    this.id = props.id;
    this.orderId = props.orderId;
    this.productId = props.productId;
    this.sku = props.sku;
    this.productName = props.productName;
    this.productDescription = props.productDescription;
    this.productMainImageUrl = props.productMainImageUrl;
    this.quantity = props.quantity;
    this.unitPriceCents = props.unitPriceCents;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }

  get subtotalCents(): number {
    return this.unitPriceCents * this.quantity;
  }
}
