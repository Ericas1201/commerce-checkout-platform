export interface UserAccountProps {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  tokenVersion?: number;
  failedLoginAttempts?: number;
  lockedUntil?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class UserAccount {
  readonly id: string;
  readonly email: string;
  private _passwordHash: string;
  private _fullName: string;
  private _phone: string;
  private _tokenVersion: number;
  private _failedLoginAttempts: number;
  private _lockedUntil: Date | null;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: UserAccountProps) {
    this.id = props.id;
    this.email = props.email.toLowerCase().trim();
    this._passwordHash = props.passwordHash;
    this._fullName = props.fullName.trim();
    this._phone = props.phone.trim();
    this._tokenVersion = props.tokenVersion ?? 0;
    this._failedLoginAttempts = props.failedLoginAttempts ?? 0;
    this._lockedUntil = props.lockedUntil ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this._updatedAt = props.updatedAt ?? new Date();
  }

  get passwordHash(): string {
    return this._passwordHash;
  }

  get fullName(): string {
    return this._fullName;
  }

  get phone(): string {
    return this._phone;
  }

  get tokenVersion(): number {
    return this._tokenVersion;
  }

  get failedLoginAttempts(): number {
    return this._failedLoginAttempts;
  }

  get lockedUntil(): Date | null {
    return this._lockedUntil;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  isLocked(now: Date = new Date()): boolean {
    if (!this._lockedUntil) {
      return false;
    }
    return this._lockedUntil.getTime() > now.getTime();
  }

  recordFailedLogin(
    now: Date = new Date(),
    maxAttempts: number = 5,
    lockDurationMinutes: number = 15,
  ): void {
    this._failedLoginAttempts += 1;
    this._updatedAt = now;
    if (this._failedLoginAttempts >= maxAttempts) {
      this._lockedUntil = new Date(
        now.getTime() + lockDurationMinutes * 60 * 1000,
      );
    }
  }

  resetFailedLogins(now: Date = new Date()): void {
    this._failedLoginAttempts = 0;
    this._lockedUntil = null;
    this._updatedAt = now;
  }

  incrementTokenVersion(now: Date = new Date()): void {
    this._tokenVersion += 1;
    this._updatedAt = now;
  }

  changePassword(newHash: string, now: Date = new Date()): void {
    this._passwordHash = newHash;
    this.incrementTokenVersion(now);
  }

  updateProfile(fullName: string, phone: string, now: Date = new Date()): void {
    this._fullName = fullName.trim();
    this._phone = phone.trim();
    this._updatedAt = now;
  }
}
