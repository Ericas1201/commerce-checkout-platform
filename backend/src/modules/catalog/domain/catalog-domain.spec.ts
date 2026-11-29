import { Product } from './product';
import { ProductImage } from './product-image';
import { Sku } from './sku';

describe('Catalog Domain: Sku, ProductImage & Product', () => {
  describe('Sku Value Object', () => {
    it('acepta y normaliza SKUs válidos', () => {
      const sku = new Sku('  sku-prod-001  ');
      expect(sku.value).toBe('SKU-PROD-001');
      expect(sku.toString()).toBe('SKU-PROD-001');
      expect(sku.equals(new Sku('SKU-PROD-001'))).toBe(true);
    });

    it('rechaza SKU vacío, muy corto, muy largo o con caracteres inválidos', () => {
      expect(() => new Sku('')).toThrow();
      expect(() => new Sku('AB')).toThrow();
      expect(() => new Sku('-ABC-123')).toThrow();
      expect(() => new Sku('A'.repeat(33))).toThrow();
      expect(() => new Sku('SKU_INVALID_UNDERSCORE')).toThrow();
    });
  });

  describe('Product & ProductImage', () => {
    it('crea un producto con múltiples imágenes ordenadas y selecciona la imagen principal', () => {
      const images = [
        new ProductImage({
          id: 'img-2',
          productId: 'prod-1',
          url: 'https://cdn.example.com/2.jpg',
          sortOrder: 1,
          isPrimary: false,
        }),
        new ProductImage({
          id: 'img-1',
          productId: 'prod-1',
          url: 'https://cdn.example.com/1.jpg',
          sortOrder: 0,
          isPrimary: true,
        }),
      ];

      const product = new Product({
        id: 'prod-1',
        sku: 'PROD-001',
        name: 'Teclado Mecánico',
        description: 'Teclado RGB switch red',
        priceCents: 25000000,
        isAvailable: true,
        images,
      });

      expect(product.sku.value).toBe('PROD-001');
      expect(product.hasImages).toBe(true);
      expect(product.mainImageUrl).toBe('https://cdn.example.com/1.jpg');
      expect(product.images[0].id).toBe('img-1');
      expect(product.images[1].id).toBe('img-2');
    });

    it('permite crear un producto sin imágenes y retorna mainImageUrl = null', () => {
      const product = new Product({
        id: 'prod-no-img',
        sku: 'PROD-NO-IMG',
        name: 'Producto Sin Imagen',
        description: 'Descripción válida',
        priceCents: 1500000,
        isAvailable: true,
        images: [],
      });

      expect(product.hasImages).toBe(false);
      expect(product.mainImageUrl).toBeNull();
    });

    it('rechaza productos con más de 5 imágenes o más de una imagen principal', () => {
      const sixImages = Array.from(
        { length: 6 },
        (_, idx) =>
          new ProductImage({
            id: `img-${idx}`,
            productId: 'p-1',
            url: `https://cdn.example.com/${idx}.jpg`,
            sortOrder: idx,
            isPrimary: idx === 0,
          }),
      );

      expect(() => {
        new Product({
          id: 'p-1',
          sku: 'PROD-006',
          name: 'Producto',
          description: 'Desc',
          priceCents: 1000,
          isAvailable: true,
          images: sixImages,
        });
      }).toThrow(/más de 5 imágenes/);

      const twoPrimaries = [
        new ProductImage({
          id: 'img-1',
          productId: 'p-1',
          url: 'https://cdn.example.com/1.jpg',
          sortOrder: 0,
          isPrimary: true,
        }),
        new ProductImage({
          id: 'img-2',
          productId: 'p-1',
          url: 'https://cdn.example.com/2.jpg',
          sortOrder: 1,
          isPrimary: true,
        }),
      ];

      expect(() => {
        new Product({
          id: 'p-1',
          sku: 'PROD-007',
          name: 'Producto',
          description: 'Desc',
          priceCents: 1000,
          isAvailable: true,
          images: twoPrimaries,
        });
      }).toThrow(/una imagen marcada como principal/);
    });
  });
});
