import { OrderItem } from './order-item';

export type OrderStatus =
  'PENDING_PAYMENT' | 'ACCEPTED' | 'ABANDONED' | 'CANCELLED';

export interface OrderSnapshotProps {
  customerFullName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingRegion: string;
  shippingNotes?: string | null;
}

export interface OrderProps extends OrderSnapshotProps {
  id?: string;
  code: string;
  userId?: string | null;
  guestSessionId?: string | null;
  customerId: string;
  status?: OrderStatus;
  subtotalCents: number;
  currency?: string;
  reservationExpiresAt?: Date | null;
  unavailableSkus?: string[];
  guestAccessExpiresAt?: Date | null;
  inventoryDeductedAt?: Date | null;
  items?: OrderItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

export class Order {
  readonly id?: string;
  readonly code: string;
  readonly userId: string | null;
  readonly guestSessionId: string | null;
  readonly customerId: string;
  readonly customerFullName: string;
  readonly customerEmail: string;
  readonly customerPhone: string;
  readonly shippingAddressLine: string;
  readonly shippingCity: string;
  readonly shippingRegion: string;
  readonly shippingNotes: string | null;
  private _status: OrderStatus;
  readonly subtotalCents: number;
  readonly currency: string;
  private _reservationExpiresAt: Date | null;
  private _unavailableSkus: string[];
  readonly guestAccessExpiresAt: Date | null;
  private _inventoryDeductedAt: Date | null;
  private _items: OrderItem[];
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: OrderProps) {
    const hasUser = Boolean(props.userId);
    const hasGuest = Boolean(props.guestSessionId);
    if ((hasUser && hasGuest) || (!hasUser && !hasGuest)) {
      throw new Error(
        'La orden debe pertenecer exactamente a un usuario o a una sesión de invitado.',
      );
    }
    if (!Number.isInteger(props.subtotalCents) || props.subtotalCents <= 0) {
      throw new Error('El subtotal debe ser un entero positivo en centavos.');
    }

    this.id = props.id;
    this.code = props.code;
    this.userId = props.userId ?? null;
    this.guestSessionId = props.guestSessionId ?? null;
    this.customerId = props.customerId;
    this.customerFullName = props.customerFullName.trim();
    this.customerEmail = props.customerEmail.toLowerCase().trim();
    this.customerPhone = props.customerPhone.trim();
    this.shippingAddressLine = props.shippingAddressLine.trim();
    this.shippingCity = props.shippingCity.trim();
    this.shippingRegion = props.shippingRegion.trim();
    this.shippingNotes = props.shippingNotes?.trim() ?? null;
    this._status = props.status ?? 'PENDING_PAYMENT';
    this.subtotalCents = props.subtotalCents;
    this.currency = props.currency ?? 'COP';
    this._reservationExpiresAt = props.reservationExpiresAt ?? null;
    this._unavailableSkus = [...(props.unavailableSkus ?? [])];
    this.guestAccessExpiresAt = props.guestAccessExpiresAt ?? null;
    this._inventoryDeductedAt = props.inventoryDeductedAt ?? null;
    this._items = [...(props.items ?? [])];
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get status(): OrderStatus {
    return this._status;
  }

  get reservationExpiresAt(): Date | null {
    return this._reservationExpiresAt;
  }

  get unavailableSkus(): string[] {
    return [...this._unavailableSkus];
  }

  get inventoryDeductedAt(): Date | null {
    return this._inventoryDeductedAt;
  }

  get items(): OrderItem[] {
    return [...this._items];
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get ownerType(): 'USER' | 'GUEST' {
    return this.userId ? 'USER' : 'GUEST';
  }

  get ownerId(): string {
    return (this.userId ?? this.guestSessionId)!;
  }

  isOwnedBy(ownerId: string, ownerType?: 'USER' | 'GUEST'): boolean {
    if (this.ownerId !== ownerId) return false;
    return ownerType ? this.ownerType === ownerType : true;
  }

  canBeReopened(): boolean {
    return this._status === 'PENDING_PAYMENT';
  }

  accept(now: Date = new Date()): void {
    this._status = 'ACCEPTED';
    this._updatedAt = now;
  }

  abandon(now: Date = new Date()): void {
    if (this._status !== 'PENDING_PAYMENT') {
      throw new Error('Solo una orden pendiente puede pasar a abandonada.');
    }
    this._status = 'ABANDONED';
    this._reservationExpiresAt = null;
    this._updatedAt = now;
  }

  cancel(now: Date = new Date()): void {
    this._status = 'CANCELLED';
    this._updatedAt = now;
  }

  markInventoryDeducted(now: Date = new Date()): void {
    this._inventoryDeductedAt = now;
    this._updatedAt = now;
  }

  setUnavailableSkus(skus: string[]): void {
    this._unavailableSkus = [...skus];
  }
}
