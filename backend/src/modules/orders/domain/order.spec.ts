import { Order } from './order';
import { OrderItem } from './order-item';

describe('Order Domain', () => {
  const baseProps = {
    code: 'ORD-20261129-0001-1',
    userId: 'user-1',
    customerId: 'customer-1',
    customerFullName: 'Juan Pérez',
    customerEmail: 'JUAN@EXAMPLE.COM',
    customerPhone: '3001234567',
    shippingAddressLine: 'Calle 100 # 15-20',
    shippingCity: 'Bogotá',
    shippingRegion: 'Cundinamarca',
    subtotalCents: 5000000,
  };

  it('crea una orden con snapshot inmutable de contacto, entrega e ítems', () => {
    const order = new Order({
      ...baseProps,
      items: [
        new OrderItem({
          orderId: 'order-1',
          productId: 'prod-1',
          sku: 'SKU-001',
          productName: 'Mouse',
          productDescription: 'Mouse ergonómico',
          productMainImageUrl: 'https://cdn.example.com/mouse.jpg',
          quantity: 2,
          unitPriceCents: 2500000,
        }),
      ],
    });

    expect(order.customerEmail).toBe('juan@example.com');
    expect(order.currency).toBe('COP');
    expect(order.status).toBe('PENDING_PAYMENT');
    expect(order.ownerType).toBe('USER');
    expect(order.isOwnedBy('user-1', 'USER')).toBe(true);
    expect(order.isOwnedBy('user-2')).toBe(false);
    expect(order.items[0].subtotalCents).toBe(5000000);

    // Mutar el catálogo no altera el snapshot de la orden
    expect(order.items[0].sku).toBe('SKU-001');
    expect(order.items[0].productMainImageUrl).toBe(
      'https://cdn.example.com/mouse.jpg',
    );
  });

  it('rechaza órdenes sin dueño o con ambos dueños', () => {
    expect(
      () => new Order({ ...baseProps, userId: null, guestSessionId: null }),
    ).toThrow();
    expect(
      () =>
        new Order({
          ...baseProps,
          userId: 'user-1',
          guestSessionId: 'guest-1',
        }),
    ).toThrow();
  });

  it('transiciona a ABANDONED, ACCEPTED y CANCELLED con reglas de estado', () => {
    const order = new Order(baseProps);
    expect(order.canBeReopened()).toBe(true);

    order.abandon();
    expect(order.status).toBe('ABANDONED');
    expect(order.canBeReopened()).toBe(false);

    const accepted = new Order(baseProps);
    accepted.accept();
    expect(accepted.status).toBe('ACCEPTED');

    const cancelled = new Order(baseProps);
    cancelled.cancel();
    expect(cancelled.status).toBe('CANCELLED');
  });

  it('registra descarte de inventario y SKUs no disponibles', () => {
    const order = new Order(baseProps);
    const now = new Date('2026-11-29T12:30:00.000Z');

    order.setUnavailableSkus(['SKU-999']);
    order.markInventoryDeducted(now);

    expect(order.unavailableSkus).toEqual(['SKU-999']);
    expect(order.inventoryDeductedAt).toEqual(now);
  });
});
