const REQUIRED_AFTER_NORMALIZE = [
  'NODE_ENV',
  'PORT',
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_ISSUER',
  'JWT_AUDIENCE',
  'JWT_ALGORITHM',
  'JWT_USER_TTL',
  'JWT_GUEST_TTL',
  'GUEST_SESSION_DAYS',
  'GUEST_ORDER_LINK_DAYS',
  'RESERVATION_MINUTES',
  'PAYMENT_WAIT_MINUTES',
  'SEED_PRODUCTS_URL',
  'SEED_PRICE_MULTIPLIER_COP',
  'PAYMENT_BASE_FEE_COP',
  'PAYMENT_SHIPPING_FEE_COP',
  'PAYMENT_PROVIDER_API_BASE_URL',
  'PAYMENT_PROVIDER_PUBLIC_KEY',
  'PAYMENT_PROVIDER_PRIVATE_KEY',
  'PAYMENT_PROVIDER_INTEGRITY_SECRET',
  'PAYMENT_PROVIDER_EVENTS_SECRET',
  'CORS_ORIGINS',
  'ARGON2_MEMORY_KIB',
  'ARGON2_TIME_COST',
  'ARGON2_PARALLELISM',
  'ARGON2_HASH_LENGTH',
  'ARGON2_SALT_LENGTH',
  'BODY_LIMIT',
  'TRUST_PROXY',
] as const;

const TEST_DEFAULTS: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '3000',
  DATABASE_URL:
    'postgresql://checkout:checkout_dev_password@localhost:5432/checkout',
  JWT_SECRET: 'test-only-secret-with-at-least-32-characters',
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
  SEED_PRICE_MULTIPLIER_COP: '100000',
  PAYMENT_BASE_FEE_COP: '0',
  PAYMENT_SHIPPING_FEE_COP: '0',
  PAYMENT_PROVIDER_API_BASE_URL: 'https://api-sandbox.co.uat.wompi.dev/v1',
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub_stagtest_test',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'prv_stagtest_test',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'stagtest_integrity_test',
  PAYMENT_PROVIDER_EVENTS_SECRET: 'stagtest_events_test',
  CORS_ORIGINS: 'http://localhost:5173',
  ARGON2_MEMORY_KIB: '65536',
  ARGON2_TIME_COST: '3',
  ARGON2_PARALLELISM: '1',
  ARGON2_HASH_LENGTH: '32',
  ARGON2_SALT_LENGTH: '16',
  BODY_LIMIT: '100kb',
  TRUST_PROXY: '1',
};

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const env = { ...config };

  if (env.NODE_ENV === 'test') {
    for (const [key, value] of Object.entries(TEST_DEFAULTS)) {
      if (env[key] === undefined || env[key] === '') {
        env[key] = value;
      }
    }
  }

  normalizeAliases(env);

  const missing = REQUIRED_AFTER_NORMALIZE.filter(
    (key) => env[key] === undefined || env[key] === '',
  );

  if (missing.length > 0) {
    throw new Error(
      `Variables de entorno requeridas ausentes: ${missing.join(', ')}`,
    );
  }

  assertPort(env.PORT);
  assertJwt(env);
  assertPositiveInteger(env.GUEST_SESSION_DAYS, 'GUEST_SESSION_DAYS');
  assertPositiveInteger(env.GUEST_ORDER_LINK_DAYS, 'GUEST_ORDER_LINK_DAYS');
  assertPositiveInteger(env.RESERVATION_MINUTES, 'RESERVATION_MINUTES');
  assertPositiveInteger(env.PAYMENT_WAIT_MINUTES, 'PAYMENT_WAIT_MINUTES');
  assertPositiveInteger(
    env.SEED_PRICE_MULTIPLIER_COP,
    'SEED_PRICE_MULTIPLIER_COP',
  );
  assertNonNegativeInteger(env.PAYMENT_BASE_FEE_COP, 'PAYMENT_BASE_FEE_COP');
  assertNonNegativeInteger(
    env.PAYMENT_SHIPPING_FEE_COP,
    'PAYMENT_SHIPPING_FEE_COP',
  );
  assertPositiveInteger(env.ARGON2_MEMORY_KIB, 'ARGON2_MEMORY_KIB');
  assertPositiveInteger(env.ARGON2_TIME_COST, 'ARGON2_TIME_COST');
  assertPositiveInteger(env.ARGON2_PARALLELISM, 'ARGON2_PARALLELISM');
  assertPositiveInteger(env.ARGON2_HASH_LENGTH, 'ARGON2_HASH_LENGTH');
  assertPositiveInteger(env.ARGON2_SALT_LENGTH, 'ARGON2_SALT_LENGTH');
  assertHttpsUrl(env.SEED_PRODUCTS_URL, 'SEED_PRODUCTS_URL');
  assertPaymentProviderBaseUrl(env.PAYMENT_PROVIDER_API_BASE_URL);
  assertDatabaseUrl(env.DATABASE_URL);
  assertCors(env.CORS_ORIGINS);

  return env;
}

function normalizeAliases(env: Record<string, unknown>): void {
  if (!env.DATABASE_URL) {
    const composed = composeDatabaseUrl(env);
    if (composed) {
      env.DATABASE_URL = composed;
    }
  }

  if (!env.CORS_ORIGINS && env.CORS_ORIGIN) {
    env.CORS_ORIGINS = env.CORS_ORIGIN;
  }

  copyAlias(env, 'ARGON2_TIME_COST', 'ARGON2_ITERATIONS');
  copyAlias(env, 'ARGON2_HASH_LENGTH', 'ARGON2_HASH_BYTES');
  copyAlias(env, 'ARGON2_SALT_LENGTH', 'ARGON2_SALT_BYTES');
}

function copyAlias(
  env: Record<string, unknown>,
  target: string,
  source: string,
): void {
  if ((env[target] === undefined || env[target] === '') && env[source]) {
    env[target] = env[source];
  }
}

function composeDatabaseUrl(env: Record<string, unknown>): string | undefined {
  const host = env.DATABASE_HOST;
  const port = env.DATABASE_PORT;
  const user = env.DATABASE_USER;
  const password = env.DATABASE_PASSWORD;
  const name = env.DATABASE_NAME;

  if (!host || !port || !user || !password || !name) {
    return undefined;
  }

  return `postgresql://${encodeURIComponent(String(user))}:${encodeURIComponent(String(password))}@${host}:${port}/${name}`;
}

function assertPort(value: unknown): void {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT debe ser un entero entre 1 y 65535');
  }
}

function assertJwt(env: Record<string, unknown>): void {
  if (String(env.JWT_SECRET).length < 32) {
    throw new Error('JWT_SECRET debe tener al menos 32 caracteres');
  }

  const algorithm = String(env.JWT_ALGORITHM).toUpperCase();
  if (!['HS256', 'RS256'].includes(algorithm)) {
    throw new Error('JWT_ALGORITHM debe ser HS256 o RS256');
  }

  env.JWT_ALGORITHM = algorithm;
}

function assertPositiveInteger(value: unknown, name: string): void {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} debe ser un entero positivo`);
  }
}

function assertNonNegativeInteger(value: unknown, name: string): void {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} debe ser un entero mayor o igual a cero`);
  }
}

function assertHttpsUrl(value: unknown, name: string): void {
  const url = String(value);
  if (!url.startsWith('https://')) {
    throw new Error(`${name} debe usar HTTPS`);
  }
}

function assertHttpUrl(value: unknown, name: string): void {
  const url = String(value);
  if (!url.startsWith('https://') && !url.startsWith('http://')) {
    throw new Error(`${name} debe ser una URL HTTP(S)`);
  }
}

function assertPaymentProviderBaseUrl(value: unknown): void {
  const url = String(value);
  if (!url.startsWith('https://')) {
    throw new Error('PAYMENT_PROVIDER_API_BASE_URL debe usar HTTPS');
  }

  if (!url.includes('sandbox')) {
    throw new Error(
      'PAYMENT_PROVIDER_API_BASE_URL debe apuntar al sandbox de PaymentProvider',
    );
  }
}

function assertDatabaseUrl(value: unknown): void {
  const url = String(value);
  if (!url.startsWith('postgres://') && !url.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL debe ser una URL de PostgreSQL');
  }
}

function assertCors(value: unknown): void {
  const origins = String(value)
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (origins.length === 0 || origins.includes('*')) {
    throw new Error('CORS_ORIGINS debe ser una allowlist explícita');
  }
}
