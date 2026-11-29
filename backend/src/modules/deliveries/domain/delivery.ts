export type DeliveryStatus = 'PREPARING' | 'SHIPPED' | 'DELIVERED';

export interface DeliveryProps {
  id?: string;
  orderId: string;
  status?: DeliveryStatus;
  recipientName: string;
  phone: string;
  addressLine: string;
  city: string;
  region: string;
  nextTransitionAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Delivery {
  readonly id?: string;
  readonly orderId: string;
  private _status: DeliveryStatus;
  readonly recipientName: string;
  readonly phone: string;
  readonly addressLine: string;
  readonly city: string;
  readonly region: string;
  private _nextTransitionAt: Date | null;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: DeliveryProps) {
    if (!props.orderId || !props.recipientName || !props.addressLine) {
      throw new Error('Los datos básicos de la entrega son obligatorios.');
    }

    this.id = props.id;
    this.orderId = props.orderId;
    this._status = props.status ?? 'PREPARING';
    this.recipientName = props.recipientName.trim();
    this.phone = props.phone.trim();
    this.addressLine = props.addressLine.trim();
    this.city = props.city.trim();
    this.region = props.region.trim();
    this._nextTransitionAt = props.nextTransitionAt ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get status(): DeliveryStatus {
    return this._status;
  }

  get nextTransitionAt(): Date | null {
    return this._nextTransitionAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  isDue(now: Date = new Date()): boolean {
    if (!this._nextTransitionAt) return false;
    return this._nextTransitionAt.getTime() <= now.getTime();
  }

  ship(now: Date = new Date(), transitionMinutes = 30): void {
    if (this._status !== 'PREPARING') {
      throw new Error('Solo una entrega PREPARING puede pasar a SHIPPED.');
    }
    this._status = 'SHIPPED';
    this._nextTransitionAt = new Date(
      now.getTime() + transitionMinutes * 60 * 1000,
    );
    this._updatedAt = now;
  }

  deliver(now: Date = new Date()): void {
    if (this._status !== 'SHIPPED') {
      throw new Error('Solo una entrega SHIPPED puede pasar a DELIVERED.');
    }
    this._status = 'DELIVERED';
    this._nextTransitionAt = null;
    this._updatedAt = now;
  }
}
