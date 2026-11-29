import { Customer } from './customer';
import { GuestSession } from './guest-session';
import { IdentityPermission } from './identity-permission';
import { UserAccount } from './user-account';

describe('Identity Domain Entities', () => {
  describe('UserAccount', () => {
    it('normaliza el email a minúsculas y recorta espacios', () => {
      const user = new UserAccount({
        id: 'user-1',
        email: '  TEST.USER@EXAMPLE.COM  ',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=1$fakehash',
        fullName: ' Juan Pérez ',
        phone: ' +573001112233 ',
      });

      expect(user.email).toBe('test.user@example.com');
      expect(user.fullName).toBe('Juan Pérez');
      expect(user.phone).toBe('+573001112233');
      expect(user.tokenVersion).toBe(0);
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.isLocked()).toBe(false);
    });

    it('bloquea la cuenta por 15 minutos tras 5 intentos fallidos', () => {
      const user = new UserAccount({
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: '$argon2id$...',
        fullName: 'Juan',
        phone: '123',
      });

      const now = new Date('2026-11-29T10:00:00.000Z');
      for (let i = 0; i < 4; i++) {
        user.recordFailedLogin(now);
      }
      expect(user.failedLoginAttempts).toBe(4);
      expect(user.isLocked(now)).toBe(false);

      user.recordFailedLogin(now);
      expect(user.failedLoginAttempts).toBe(5);
      expect(user.isLocked(now)).toBe(true);
      expect(user.lockedUntil).toEqual(new Date('2026-11-29T10:15:00.000Z'));

      const later = new Date('2026-11-29T10:16:00.000Z');
      expect(user.isLocked(later)).toBe(false);

      user.resetFailedLogins(later);
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.lockedUntil).toBeNull();
    });

    it('incrementa tokenVersion al cerrar sesión o cambiar contraseña', () => {
      const user = new UserAccount({
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: 'old-hash',
        fullName: 'Juan',
        phone: '123',
        tokenVersion: 1,
      });

      user.incrementTokenVersion();
      expect(user.tokenVersion).toBe(2);

      user.changePassword('new-hash');
      expect(user.passwordHash).toBe('new-hash');
      expect(user.tokenVersion).toBe(3);
    });

    it('actualiza el perfil recortando espacios', () => {
      const user = new UserAccount({
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: 'hash',
        fullName: 'Old Name',
        phone: '111',
      });

      user.updateProfile('  New Name  ', '  222  ');
      expect(user.fullName).toBe('New Name');
      expect(user.phone).toBe('222');
    });
  });

  describe('GuestSession', () => {
    it('comprueba expiración y renovación de 7 días', () => {
      const baseDate = new Date('2026-11-29T10:00:00.000Z');
      const expiresAt = new Date('2026-12-06T10:00:00.000Z');
      const session = new GuestSession({
        id: 'guest-1',
        expiresAt,
      });

      expect(session.isExpired(baseDate)).toBe(false);
      expect(session.isClosed()).toBe(false);
      expect(session.isValid(baseDate)).toBe(true);

      const afterExpiration = new Date('2026-12-07T10:00:00.000Z');
      expect(session.isExpired(afterExpiration)).toBe(true);
      expect(session.isValid(afterExpiration)).toBe(false);

      session.renew(baseDate, 7);
      expect(session.expiresAt).toEqual(new Date('2026-12-06T10:00:00.000Z'));

      session.close(baseDate);
      expect(session.isClosed()).toBe(true);
      expect(session.isValid(baseDate)).toBe(false);
      expect(session.tokenVersion).toBe(1);
    });
  });

  describe('Customer', () => {
    it('permite crear un cliente con usuario registrado', () => {
      const customer = new Customer({
        id: 'cust-1',
        userId: 'user-1',
        fullName: 'Juan Pérez',
        email: 'juan@example.com',
        phone: '3001234567',
        addressLine: 'Calle 100 # 15-20',
        city: 'Bogotá',
        region: 'Cundinamarca',
      });

      expect(customer.userId).toBe('user-1');
      expect(customer.guestSessionId).toBeNull();
      expect(customer.fullName).toBe('Juan Pérez');
    });

    it('permite crear un cliente con sesión de invitado', () => {
      const customer = new Customer({
        id: 'cust-2',
        guestSessionId: 'guest-1',
        fullName: 'Invitado',
        email: 'invitado@example.com',
        phone: '3009998877',
        addressLine: 'Cra 7 # 72-01',
        city: 'Medellín',
        region: 'Antioquia',
      });

      expect(customer.guestSessionId).toBe('guest-1');
      expect(customer.userId).toBeNull();
    });

    it('falla si tiene ambos o ninguno entre userId y guestSessionId', () => {
      expect(() => {
        new Customer({
          id: 'cust-err',
          userId: 'user-1',
          guestSessionId: 'guest-1',
          fullName: 'Test',
          email: 'test@example.com',
          phone: '123',
          addressLine: 'Dir',
          city: 'City',
          region: 'Region',
        });
      }).toThrow();

      expect(() => {
        new Customer({
          id: 'cust-err-2',
          userId: null,
          guestSessionId: null,
          fullName: 'Test',
          email: 'test@example.com',
          phone: '123',
          addressLine: 'Dir',
          city: 'City',
          region: 'Region',
        });
      }).toThrow();
    });
  });

  describe('IdentityPermission', () => {
    it('crea permiso con tipo de identidad y código', () => {
      const perm = new IdentityPermission({
        id: 'perm-1',
        identityType: 'GUEST',
        permissionCode: 'CART_READ',
      });

      expect(perm.identityType).toBe('GUEST');
      expect(perm.permissionCode).toBe('CART_READ');
    });
  });
});
