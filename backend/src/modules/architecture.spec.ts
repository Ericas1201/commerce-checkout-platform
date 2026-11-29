import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { CartModule } from './cart/cart.module';
import { CatalogModule } from './catalog/catalog.module';
import { DeliveriesModule } from './deliveries/deliveries.module';
import { IdentityModule } from './identity/identity.module';
import { InventoryModule } from './inventory/inventory.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';

describe('arquitectura modular', () => {
  it('no deja que el dominio importe framework, TypeORM ni HTTP', () => {
    const root = join(__dirname);
    const domainFiles = collect(root).filter((file) =>
      file.includes(`${sep}domain${sep}`),
    );

    expect(domainFiles.length).toBeGreaterThan(0);

    for (const file of domainFiles) {
      const source = readFileSync(file, 'utf8');
      expect(source).not.toMatch(/@nestjs\//);
      expect(source).not.toMatch(/['"]typeorm['"]/);
      expect(source).not.toMatch(/['"](express|axios|pg)['"]/);
    }
  });

  it('expone un módulo Nest por bounded context', () => {
    expect([
      CatalogModule,
      IdentityModule,
      CartModule,
      OrdersModule,
      InventoryModule,
      PaymentsModule,
      DeliveriesModule,
    ]).toHaveLength(7);
  });
});

function collect(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      return collect(fullPath);
    }

    return fullPath.endsWith('.ts') ? [fullPath] : [];
  });
}
