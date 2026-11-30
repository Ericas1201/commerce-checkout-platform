import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  it('falla al arrancar si faltan variables obligatorias', () => {
    expect(() => validateEnv({ NODE_ENV: 'development' })).toThrow(
      /Variables de entorno requeridas ausentes: .*DATABASE_URL/,
    );
  });

  it('acepta alias de base, argon2 y cors', () => {
    const env = validateEnv({
      ...validDevelopmentEnv(),
      DATABASE_URL: '',
      DATABASE_HOST: 'localhost',
      DATABASE_PORT: '5432',
      DATABASE_USER: 'checkout',
      DATABASE_PASSWORD: 'change_me',
      DATABASE_NAME: 'checkout',
      ARGON2_TIME_COST: '',
      ARGON2_HASH_LENGTH: '',
      ARGON2_SALT_LENGTH: '',
      ARGON2_ITERATIONS: '3',
      ARGON2_HASH_BYTES: '32',
      ARGON2_SALT_BYTES: '16',
      CORS_ORIGINS: '',
      CORS_ORIGIN: 'http://localhost:5173',
    });

    expect(env.DATABASE_URL).toBe(
      'postgresql://checkout:change_me@localhost:5432/checkout',
    );
    expect(env.ARGON2_TIME_COST).toBe('3');
    expect(env.CORS_ORIGINS).toBe('http://localhost:5173');
  });

  it('rechaza algoritmo, secreto corto, CORS abierto y PaymentProvider fuera de sandbox', () => {
    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        JWT_ALGORITHM: 'none',
      }),
    ).toThrow('JWT_ALGORITHM debe ser HS256 o RS256');

    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        JWT_SECRET: 'short',
      }),
    ).toThrow('JWT_SECRET debe tener al menos 32 caracteres');

    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        CORS_ORIGINS: '*',
      }),
    ).toThrow('CORS_ORIGINS debe ser una allowlist explícita');

    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        PAYMENT_PROVIDER_API_BASE_URL: 'http://sandbox.wompi.co/v1',
      }),
    ).toThrow('PAYMENT_PROVIDER_API_BASE_URL debe usar HTTPS');

    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        PAYMENT_PROVIDER_API_BASE_URL: 'https://production.wompi.co/v1',
      }),
    ).toThrow(
      'PAYMENT_PROVIDER_API_BASE_URL debe apuntar al sandbox de PaymentProvider',
    );

    expect(() => validateEnv({ ...validDevelopmentEnv(), PORT: '0' })).toThrow(
      'PORT debe ser un entero entre 1 y 65535',
    );
    expect(() =>
      validateEnv({ ...validDevelopmentEnv(), GUEST_SESSION_DAYS: '0' }),
    ).toThrow('GUEST_SESSION_DAYS debe ser un entero positivo');
    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        SEED_PRODUCTS_URL: 'http://example.test',
      }),
    ).toThrow('SEED_PRODUCTS_URL debe usar HTTPS');
    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        PAYMENT_PROVIDER_REDIRECT_URL: 'ftp://local',
      }),
    ).toThrow('PAYMENT_PROVIDER_REDIRECT_URL debe ser una URL HTTP(S)');
    expect(() =>
      validateEnv({
        ...validDevelopmentEnv(),
        DATABASE_URL: 'mysql://localhost/checkout',
      }),
    ).toThrow('DATABASE_URL debe ser una URL de PostgreSQL');
    expect(() =>
      validateEnv({ ...validDevelopmentEnv(), CORS_ORIGINS: ' , ' }),
    ).toThrow('CORS_ORIGINS debe ser una allowlist explícita');
  });

  it('completa variables vacías en pruebas y acepta postgres://', () => {
    const env = validateEnv({
      NODE_ENV: 'test',
      PORT: '',
      DATABASE_URL: 'postgres://checkout:secret@localhost:5432/checkout',
    });

    expect(env.PORT).toBe('3000');
    expect(env.DATABASE_URL).toContain('postgres://');
  });
});

function validDevelopmentEnv(): Record<string, string> {
  return {
    NODE_ENV: 'development',
    PORT: '3000',
    DATABASE_URL: 'postgresql://checkout:change_me@localhost:5432/checkout',
    JWT_SECRET: 'development-secret-with-at-least-32-characters',
    JWT_ISSUER: 'commerce-checkout',
    JWT_AUDIENCE: 'commerce-checkout-web',
    JWT_ALGORITHM: 'HS256',
    JWT_USER_TTL: '15m',
    JWT_GUEST_TTL: '7d',
    GUEST_SESSION_DAYS: '7',
    GUEST_ORDER_LINK_DAYS: '30',
    RESERVATION_MINUTES: '30',
    PAYMENT_WAIT_MINUTES: '5',
    SEED_PRODUCTS_URL: 'https://dummyjson.com/products?limit=30',
    SEED_PRICE_MULTIPLIER_COP: '400000',
    PAYMENT_PROVIDER_API_BASE_URL: 'https://api-sandbox.co.uat.wompi.dev/v1',
    PAYMENT_PROVIDER_PUBLIC_KEY: 'pub_stagtest_replace_me',
    PAYMENT_PROVIDER_PRIVATE_KEY: 'prv_stagtest_replace_me',
    PAYMENT_PROVIDER_INTEGRITY_SECRET: 'stagtest_integrity_replace_me',
    PAYMENT_PROVIDER_EVENTS_SECRET: 'stagtest_events_replace_me',
    PAYMENT_PROVIDER_REDIRECT_URL: 'http://localhost:5173/checkout/result',
    CORS_ORIGINS: 'http://localhost:5173',
    ARGON2_MEMORY_KIB: '65536',
    ARGON2_TIME_COST: '3',
    ARGON2_PARALLELISM: '1',
    ARGON2_HASH_LENGTH: '32',
    ARGON2_SALT_LENGTH: '16',
    BODY_LIMIT: '100kb',
    TRUST_PROXY: '1',
  };
}
