export interface CustomerProps {
  id: string;
  userId?: string | null;
  guestSessionId?: string | null;
  fullName: string;
  email: string;
  phone: string;
  addressLine: string;
  city: string;
  region: string;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Customer {
  readonly id: string;
  readonly userId: string | null;
  readonly guestSessionId: string | null;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly addressLine: string;
  readonly city: string;
  readonly region: string;
  readonly notes: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: CustomerProps) {
    const hasUser = Boolean(props.userId);
    const hasGuest = Boolean(props.guestSessionId);

    if ((hasUser && hasGuest) || (!hasUser && !hasGuest)) {
      throw new Error(
        'El cliente debe estar asociado exactamente a un usuario registrado o a una sesión de invitado.',
      );
    }

    this.id = props.id;
    this.userId = props.userId ?? null;
    this.guestSessionId = props.guestSessionId ?? null;
    this.fullName = props.fullName.trim();
    this.email = props.email.toLowerCase().trim();
    this.phone = props.phone.trim();
    this.addressLine = props.addressLine.trim();
    this.city = props.city.trim();
    this.region = props.region.trim();
    this.notes = props.notes?.trim() ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }
}
