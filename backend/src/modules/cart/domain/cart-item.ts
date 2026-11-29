export interface CartItemProps {
  id: string;
  cartId: string;
  productId: string;
  quantity: number;
  referencePriceCents: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export class CartItem {
  readonly id: string;
  readonly cartId: string;
  readonly productId: string;
  private _quantity: number;
  private _referencePriceCents: number;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: CartItemProps) {
    if (!Number.isInteger(props.quantity) || props.quantity < 1) {
      throw new Error('La cantidad del ítem debe ser un entero >= 1.');
    }
    if (
      !Number.isInteger(props.referencePriceCents) ||
      props.referencePriceCents <= 0
    ) {
      throw new Error(
        'El precio de referencia debe ser un entero positivo en centavos.',
      );
    }

    this.id = props.id;
    this.cartId = props.cartId;
    this.productId = props.productId;
    this._quantity = props.quantity;
    this._referencePriceCents = props.referencePriceCents;
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get quantity(): number {
    return this._quantity;
  }

  get referencePriceCents(): number {
    return this._referencePriceCents;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  setQuantity(quantity: number, now: Date = new Date()): void {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error('La cantidad debe ser un entero >= 1.');
    }
    this._quantity = quantity;
    this._updatedAt = now;
  }

  updateReferencePrice(priceCents: number, now: Date = new Date()): void {
    if (!Number.isInteger(priceCents) || priceCents <= 0) {
      throw new Error('El precio de referencia debe ser un entero positivo.');
    }
    this._referencePriceCents = priceCents;
    this._updatedAt = now;
  }
}
