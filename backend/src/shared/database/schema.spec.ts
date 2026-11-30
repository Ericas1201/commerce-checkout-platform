import { getMetadataArgsStorage } from 'typeorm';
import { IDENTITY_PERMISSIONS } from '../../modules/identity/infrastructure/persistence/identity-permission.catalog';
import { DATABASE_ENTITIES } from './entities';
import { InitialSchema1764432000000 } from './migrations/1764432000000-InitialSchema';
import { buildTypeOrmOptions } from './typeorm.config';

describe('esquema relacional', () => {
  it('registra las tablas, checks e índices parciales del modelo', () => {
    expect(DATABASE_ENTITIES.length).toBeGreaterThan(0);
    const storage = getMetadataArgsStorage();
    const tables = storage.tables.map((table) => table.name);

    expect(tables).toEqual(
      expect.arrayContaining([
        'users',
        'guest_sessions',
        'identity_permissions',
        'customers',
        'products',
        'product_images',
        'inventory',
        'carts',
        'cart_items',
        'orders',
        'order_items',
        'payment_transactions',
        'webhook_receipts',
        'inventory_reservations',
        'inventory_reservation_items',
        'deliveries',
      ]),
    );

    const checks = storage.checks.map((check) => check.expression).join('\n');
    expect(checks).toContain(`"email" = lower("email")`);
    expect(checks).toContain(`"on_hand" >= "reserved"`);
    expect(checks).toContain(
      `("user_id" IS NOT NULL) <> ("guest_session_id" IS NOT NULL)`,
    );
    expect(checks).toContain(`"attempt_number" IN (1, 2, 3)`);

    const indexes = storage.indices
      .filter((index) => index.where)
      .map((index) => `${index.name}:${index.where}`);
    expect(indexes).toEqual(
      expect.arrayContaining([
        `UQ_carts_active_user:"status" = 'ACTIVE'`,
        `UQ_carts_active_guest:"status" = 'ACTIVE'`,
        `UQ_product_images_primary:"is_primary" = true`,
        `UQ_payment_transactions_payment_provider:"payment_provider_transaction_id" IS NOT NULL`,
      ]),
    );
  });

  it('no da a GUEST permisos exclusivos de USER', () => {
    const guest = IDENTITY_PERMISSIONS.filter(
      (permission) => permission.identityType === 'GUEST',
    ).map((permission) => permission.permissionCode);

    expect(guest).toContain('ORDER_READ_OWN');
    expect(guest).not.toContain('ORDER_LIST_OWN');
    expect(guest).not.toContain('PROFILE_READ');
  });

  it('desactiva synchronize y deja la migración reversible', async () => {
    const options = buildTypeOrmOptions({
      DATABASE_URL: 'postgresql://checkout:secret@localhost:5432/checkout',
      NODE_ENV: 'test',
    });

    expect(options.synchronize).toBe(false);
    expect(options.type).toBe('postgres');

    const queries: string[] = [];
    const runner = {
      query: async (sql: string) => {
        queries.push(sql);
      },
    };
    const migration = new InitialSchema1764432000000();

    await migration.up(runner as never);
    const sql = queries.join('\n');
    expect(sql).toContain('ON DELETE CASCADE');
    expect(sql).toContain(`WHERE "status" = 'ACTIVE'`);
    expect(sql).toContain(`'GUEST', 'ORDER_READ_OWN'`);
    expect(sql).not.toContain(`'GUEST', 'ORDER_LIST_OWN'`);

    queries.length = 0;
    await migration.down(runner as never);
    expect(queries.join('\n')).toContain('DROP TABLE IF EXISTS "users"');
  });
});
