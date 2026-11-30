export type PaymentTransactionStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface PaymentTransactionProps {
  id?: string;
  orderId: string;
  attemptNumber: 1 | 2 | 3;
  reference: string;
  amountCents: number;
  currency?: 'COP';
  status?: PaymentTransactionStatus;
  paymentProviderTransactionId?: string | null;
  integritySignature?: string | null;
  closedByCustomer?: boolean;
  lastVerifiedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export function buildPaymentReference(
  orderCode: string,
  attemptNumber: 1 | 2 | 3,
): string {
  return `${orderCode}-${attemptNumber}`;
}

export class PaymentTransaction {
  readonly id?: string;
  readonly orderId: string;
  readonly attemptNumber: 1 | 2 | 3;
  readonly reference: string;
  readonly amountCents: number;
  readonly currency: 'COP';
  private _status: PaymentTransactionStatus;
  private _paymentProviderTransactionId: string | null;
  private _integritySignature: string | null;
  private _closedByCustomer: boolean;
  private _lastVerifiedAt: Date | null;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: PaymentTransactionProps) {
    if (![1, 2, 3].includes(props.attemptNumber)) {
      throw new Error('El número de intento debe estar entre 1 y 3.');
    }
    if (!Number.isInteger(props.amountCents) || props.amountCents <= 0) {
      throw new Error('El monto debe ser un entero positivo en centavos.');
    }
    if (!props.reference || !props.reference.trim()) {
      throw new Error('La referencia de pago es obligatoria.');
    }

    this.id = props.id;
    this.orderId = props.orderId;
    this.attemptNumber = props.attemptNumber;
    this.reference = props.reference.trim();
    this.amountCents = props.amountCents;
    this.currency = props.currency ?? 'COP';
    this._status = props.status ?? 'PENDING';
    this._paymentProviderTransactionId =
      props.paymentProviderTransactionId ?? null;
    this._integritySignature = props.integritySignature ?? null;
    this._closedByCustomer = props.closedByCustomer ?? false;
    this._lastVerifiedAt = props.lastVerifiedAt ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get status(): PaymentTransactionStatus {
    return this._status;
  }

  get paymentProviderTransactionId(): string | null {
    return this._paymentProviderTransactionId;
  }

  get integritySignature(): string | null {
    return this._integritySignature;
  }

  get closedByCustomer(): boolean {
    return this._closedByCustomer;
  }

  get lastVerifiedAt(): Date | null {
    return this._lastVerifiedAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  isPending(): boolean {
    return this._status === 'PENDING';
  }

  setIntegritySignature(signature: string): void {
    this._integritySignature = signature;
  }

  setPaymentProviderTransactionId(id: string): void {
    this._paymentProviderTransactionId = id;
  }

  approve(now: Date = new Date()): void {
    this._status = 'APPROVED';
    this._updatedAt = now;
  }

  reject(now: Date = new Date(), closedByCustomer = false): void {
    this._status = 'REJECTED';
    this._closedByCustomer = closedByCustomer;
    this._updatedAt = now;
  }

  cancel(now: Date = new Date()): void {
    this._status = 'CANCELLED';
    this._updatedAt = now;
  }

  markVerified(now: Date = new Date()): void {
    this._lastVerifiedAt = now;
    this._updatedAt = now;
  }
}
