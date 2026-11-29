import { CartItem } from './cart-item';

export type CartStatus = 'ACTIVE' | 'CHECKOUT' | 'REPLACED';
export type CartOwnerType = 'USER' | 'GUEST';

export interface CartProps {
  id: string;
  userId?: string | null;
  guestSessionId?: string | null;
  status?: CartStatus;
  items?: CartItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

export class Cart {
  readonly id: string;
  private _userId: string | null;
  private _guestSessionId: string | null;
  private _status: CartStatus;
  private _items: CartItem[];
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: CartProps) {
    const hasUser = Boolean(props.userId);
    const hasGuest = Boolean(props.guestSessionId);

    if ((hasUser && hasGuest) || (!hasUser && !hasGuest)) {
      throw new Error(
        'El carrito debe pertenecer exactamente a un usuario o a una sesión de invitado.',
      );
    }

    this.id = props.id;
    this._userId = props.userId ?? null;
    this._guestSessionId = props.guestSessionId ?? null;
    this._status = props.status ?? 'ACTIVE';
    this._items = [...(props.items ?? [])];
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get userId(): string | null {
    return this._userId;
  }

  get guestSessionId(): string | null {
    return this._guestSessionId;
  }

  get status(): CartStatus {
    return this._status;
  }

  get items(): CartItem[] {
    return [...this._items];
  }

  get isEmpty(): boolean {
    return this._items.length === 0;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get ownerType(): CartOwnerType {
    return this._userId ? 'USER' : 'GUEST';
  }

  get ownerId(): string {
    return (this._userId ?? this._guestSessionId)!;
  }

  isOwnedBy(ownerId: string, ownerType?: CartOwnerType): boolean {
    if (this.ownerId !== ownerId) {
      return false;
    }
    return ownerType ? this.ownerType === ownerType : true;
  }

  markAsCheckout(now: Date = new Date()): void {
    this._status = 'CHECKOUT';
    this._updatedAt = now;
  }

  markAsReplaced(now: Date = new Date()): void {
    this._status = 'REPLACED';
    this._updatedAt = now;
  }

  findItem(productId: string): CartItem | undefined {
    return this._items.find((item) => item.productId === productId);
  }

  addOrIncrementItem(
    productId: string,
    quantity: number,
    referencePriceCents: number,
    itemIdGenerator: () => string,
    now: Date = new Date(),
  ): CartItem {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error('La cantidad debe ser un entero >= 1.');
    }

    const existing = this.findItem(productId);
    if (existing) {
      existing.setQuantity(existing.quantity + quantity, now);
      existing.updateReferencePrice(referencePriceCents, now);
      this._updatedAt = now;
      return existing;
    }

    const newItem = new CartItem({
      id: itemIdGenerator(),
      cartId: this.id,
      productId,
      quantity,
      referencePriceCents,
      createdAt: now,
      updatedAt: now,
    });

    this._items.push(newItem);
    this._updatedAt = now;
    return newItem;
  }

  updateItemQuantity(
    productId: string,
    quantity: number,
    now: Date = new Date(),
  ): boolean {
    const item = this.findItem(productId);
    if (!item) {
      return false;
    }
    item.setQuantity(quantity, now);
    this._updatedAt = now;
    return true;
  }

  removeItem(productId: string, now: Date = new Date()): boolean {
    const index = this._items.findIndex((item) => item.productId === productId);
    if (index === -1) {
      return false;
    }
    this._items.splice(index, 1);
    this._updatedAt = now;
    return true;
  }

  clear(now: Date = new Date()): void {
    this._items = [];
    this._updatedAt = now;
  }
}
