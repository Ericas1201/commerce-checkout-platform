import { randomUUID } from 'crypto';

export type ReservationStatus = 'ACTIVE' | 'RELEASED' | 'CONFIRMED';

export interface InventoryReservationItemProps {
  id?: string;
  reservationId: string;
  productId: string;
  quantity: number;
}

export class InventoryReservationItem {
  readonly reservationId: string;
  readonly productId: string;
  readonly quantity: number;

  constructor(props: InventoryReservationItemProps) {
    if (!Number.isInteger(props.quantity) || props.quantity < 1) {
      throw new Error('La cantidad reservada debe ser un entero >= 1.');
    }

    this.reservationId = props.reservationId;
    this.productId = props.productId;
    this.quantity = props.quantity;
  }
}

export interface InventoryReservationProps {
  id?: string;
  orderId: string;
  status?: ReservationStatus;
  expiresAt: Date;
  items?: InventoryReservationItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

export class InventoryReservation {
  readonly id: string;
  readonly orderId: string;
  private _status: ReservationStatus;
  private _expiresAt: Date;
  private _items: InventoryReservationItem[];
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: InventoryReservationProps) {
    this.id = props.id ?? randomUUID();
    this.orderId = props.orderId;
    this._status = props.status ?? 'ACTIVE';
    this._expiresAt = props.expiresAt;
    this._items = [...(props.items ?? [])];
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get status(): ReservationStatus {
    return this._status;
  }

  get expiresAt(): Date {
    return this._expiresAt;
  }

  get items(): InventoryReservationItem[] {
    return [...this._items];
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  isActive(): boolean {
    return this._status === 'ACTIVE';
  }

  isExpired(now: Date = new Date()): boolean {
    return this._expiresAt.getTime() <= now.getTime();
  }

  addItem(productId: string, quantity: number): void {
    this._items.push(
      new InventoryReservationItem({
        reservationId: this.id,
        productId,
        quantity,
      }),
    );
  }

  release(now: Date = new Date()): void {
    this._status = 'RELEASED';
    this._updatedAt = now;
  }

  confirm(now: Date = new Date()): void {
    this._status = 'CONFIRMED';
    this._updatedAt = now;
  }
}
