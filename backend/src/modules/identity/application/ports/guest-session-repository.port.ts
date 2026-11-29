import { GuestSession } from '../../domain/guest-session';

export const GUEST_SESSION_REPOSITORY_PORT = Symbol(
  'GUEST_SESSION_REPOSITORY_PORT',
);

export interface GuestSessionRepositoryPort {
  findById(id: string): Promise<GuestSession | null>;
  save(session: GuestSession): Promise<GuestSession>;
}
