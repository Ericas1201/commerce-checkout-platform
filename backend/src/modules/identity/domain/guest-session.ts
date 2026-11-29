export interface GuestSessionProps {
  id: string;
  tokenVersion?: number;
  expiresAt: Date;
  closedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class GuestSession {
  readonly id: string;
  private _tokenVersion: number;
  private _expiresAt: Date;
  private _closedAt: Date | null;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: GuestSessionProps) {
    this.id = props.id;
    this._tokenVersion = props.tokenVersion ?? 0;
    this._expiresAt = props.expiresAt;
    this._closedAt = props.closedAt ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get tokenVersion(): number {
    return this._tokenVersion;
  }

  get expiresAt(): Date {
    return this._expiresAt;
  }

  get closedAt(): Date | null {
    return this._closedAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  isExpired(now: Date = new Date()): boolean {
    return this._expiresAt.getTime() <= now.getTime();
  }

  isClosed(): boolean {
    return this._closedAt !== null;
  }

  isValid(now: Date = new Date()): boolean {
    return !this.isClosed() && !this.isExpired(now);
  }

  renew(now: Date = new Date(), sessionDays: number = 7): void {
    this._expiresAt = new Date(
      now.getTime() + sessionDays * 24 * 60 * 60 * 1000,
    );
    this._updatedAt = now;
  }

  close(now: Date = new Date()): void {
    this._closedAt = now;
    this._tokenVersion += 1;
    this._updatedAt = now;
  }
}
