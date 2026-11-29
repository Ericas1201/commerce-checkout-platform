import {
  OFFLINE_FALLBACK_PRODUCTS,
  deterministicUuid,
  fetchDummyJsonProducts,
  generateDeterministicSku,
  generateDeterministicStock,
  normalizeProductImages,
} from './catalog.seed';

describe('Catalog Seeder & Deterministic Generators', () => {
  it('genera SKU determinísticos válidos que cumplen ^[A-Z0-9][A-Z0-9-]{2,31}$', () => {
    const sample = OFFLINE_FALLBACK_PRODUCTS[0];
    const sku1 = generateDeterministicSku(sample);
    const sku2 = generateDeterministicSku(sample);

    expect(sku1).toBe(sku2);
    expect(sku1.length).toBeGreaterThanOrEqual(3);
    expect(sku1.length).toBeLessThanOrEqual(32);
    expect(/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(sku1)).toBe(true);
  });

  it('genera stock determinístico respetando stock propio o por defecto >= 0', () => {
    const itemWithStock = {
      id: 1,
      title: 'A',
      description: 'B',
      price: 10,
      stock: 15,
    };
    const itemWithoutStock = { id: 2, title: 'A', description: 'B', price: 10 };

    expect(generateDeterministicStock(itemWithStock, 0)).toBe(15);
    expect(
      generateDeterministicStock(itemWithoutStock, 1),
    ).toBeGreaterThanOrEqual(0);
  });

  it('normaliza imágenes con tope de 5, primera como principal y último producto sin imágenes', () => {
    const item = {
      id: 1,
      title: 'Test',
      description: 'Desc',
      price: 10,
      images: ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg', '7.jpg'],
    };

    // Primer producto en lista no es último: máximo 5 imágenes
    const firstNormalized = normalizeProductImages(item, 0, 5);
    expect(firstNormalized.length).toBe(5);

    // Último producto queda sin imágenes para fallback
    const lastNormalized = normalizeProductImages(item, 4, 5);
    expect(lastNormalized.length).toBe(0);
  });

  it('fetchDummyJsonProducts cae a respaldo offline si la red falla o responde error', async () => {
    const mockFetch = jest.fn().mockRejectedValue(new Error('Network failure'));
    const products = await fetchDummyJsonProducts(
      'https://dummyjson.com/products',
      mockFetch,
    );

    expect(products.length).toBe(30);
    expect(products[0].title).toBe('Producto DummyJSON 1');
  });

  it('fetchDummyJsonProducts procesa respuesta mockeada de DummyJSON sin depender de red externa', async () => {
    const mockResponse = {
      ok: true,
      json: async () => ({
        products: [
          {
            id: 100,
            title: 'Custom Product',
            description: 'Custom desc',
            price: 50,
            images: [],
          },
        ],
      }),
    };
    const mockFetch = jest.fn().mockResolvedValue(mockResponse as Response);

    const products = await fetchDummyJsonProducts(
      'https://dummyjson.com/products',
      mockFetch,
    );
    expect(products).toHaveLength(1);
    expect(products[0].id).toBe(100);
    expect(products[0].title).toBe('Custom Product');
  });

  it('genera UUIDs determinísticos válidos', () => {
    const uuid1 = deterministicUuid('test', 'SKU-001');
    const uuid2 = deterministicUuid('test', 'SKU-001');

    expect(uuid1).toBe(uuid2);
    expect(uuid1).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
