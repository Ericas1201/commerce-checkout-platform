export interface InventoryProps {
  productId: string;
  onHand: number;
  reserved?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Inventory {
  readonly productId: string;
  private _onHand: number;
  private _reserved: number;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: InventoryProps) {
    const onHand = props.onHand;
    const reserved = props.reserved ?? 0;

    if (!Number.isInteger(onHand) || onHand < 0) {
      throw new Error(
        'Las existencias en mano (onHand) deben ser un entero >= 0.',
      );
    }
    if (!Number.isInteger(reserved) || reserved < 0) {
      throw new Error(
        'Las unidades reservadas (reserved) deben ser un entero >= 0.',
      );
    }
    if (onHand < reserved) {
      throw new Error(
        'Las existencias en mano no pueden ser menores que las reservadas.',
      );
    }

    this.productId = props.productId;
    this._onHand = onHand;
    this._reserved = reserved;
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get onHand(): number {
    return this._onHand;
  }

  get reserved(): number {
    return this._reserved;
  }

  get available(): number {
    return this._onHand - this._reserved;
  }

  get isAvailable(): boolean {
    return this.available > 0;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  canReserve(quantity: number): boolean {
    return (
      Number.isInteger(quantity) && quantity > 0 && this.available >= quantity
    );
  }

  reserve(quantity: number, now: Date = new Date()): void {
    if (!this.canReserve(quantity)) {
      throw new Error(
        `No hay unidades disponibles suficientes para reservar ${quantity} (disponibles: ${this.available}).`,
      );
    }
    this._reserved += quantity;
    this._updatedAt = now;
  }

  release(quantity: number, now: Date = new Date()): void {
    if (
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      this._reserved < quantity
    ) {
      throw new Error('Cantidad inválida al liberar reserva de inventario.');
    }
    this._reserved -= quantity;
    this._updatedAt = now;
  }

  deductFromReserved(quantity: number, now: Date = new Date()): void {
    if (
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      this._reserved < quantity ||
      this._onHand < quantity
    ) {
      throw new Error(
        'No se puede descontar de la reserva: cantidades inconsistentes.',
      );
    }
    this._reserved -= quantity;
    this._onHand -= quantity;
    this._updatedAt = now;
  }

  deductDirect(quantity: number, now: Date = new Date()): void {
    if (!this.canReserve(quantity)) {
      throw new Error(
        'Existencias disponibles insuficientes para descuento directo.',
      );
    }
    this._onHand -= quantity;
    this._updatedAt = now;
  }
}
