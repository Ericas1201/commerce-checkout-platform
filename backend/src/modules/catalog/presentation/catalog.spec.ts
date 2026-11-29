import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { Repository } from 'typeorm';
import { configureApp } from '../../../app.setup';
import { INVENTORY_REPOSITORY_PORT } from '../../inventory/application/ports/inventory-repository.port';
import { Inventory } from '../../inventory/domain/inventory';
import { CATALOG_REPOSITORY_PORT } from '../application/ports/catalog-repository.port';
import { GetProductDetailBySkuUseCase } from '../application/use-cases/get-product-detail-by-sku.use-case';
import { ListCatalogProductsUseCase } from '../application/use-cases/list-catalog-products.use-case';
import { Product } from '../domain/product';
import { ProductImage } from '../domain/product-image';
import { TypeOrmCatalogRepository } from '../infrastructure/adapters/typeorm-catalog.repository';
import { ProductImageEntity } from '../infrastructure/persistence/product-image.entity';
import { ProductEntity } from '../infrastructure/persistence/product.entity';
import { CatalogController } from './controllers/catalog.controller';

describe('Catalog Repository, Use Cases & Controller', () => {
  describe('TypeOrmCatalogRepository', () => {
    let mockProductRepo: jest.Mocked<Partial<Repository<ProductEntity>>>;
    let mockImageRepo: jest.Mocked<Partial<Repository<ProductImageEntity>>>;
    let repo: TypeOrmCatalogRepository;

    beforeEach(() => {
      mockProductRepo = {
        find: jest.fn(),
        findOne: jest.fn(),
        save: jest.fn(),
      };
      mockImageRepo = {
        find: jest.fn(),
        delete: jest.fn(),
        save: jest.fn(),
      };
      repo = new TypeOrmCatalogRepository(
        mockProductRepo as Repository<ProductEntity>,
        mockImageRepo as Repository<ProductImageEntity>,
      );
    });

    it('lista todos los productos junto con sus imágenes ordenadas', async () => {
      const p1 = new ProductEntity();
      p1.id = 'p-1';
      p1.sku = 'SKU-001';
      p1.name = 'Laptop';
      p1.description = 'Laptop Pro';
      p1.priceCents = 450000000;
      p1.isAvailable = true;
      p1.createdAt = new Date();
      p1.updatedAt = new Date();

      const img1 = new ProductImageEntity();
      img1.id = 'img-1';
      img1.productId = 'p-1';
      img1.url = 'https://cdn.example.com/1.jpg';
      img1.sortOrder = 0;
      img1.isPrimary = true;

      (mockProductRepo.find as jest.Mock).mockResolvedValue([p1]);
      (mockImageRepo.find as jest.Mock).mockResolvedValue([img1]);

      const all = await repo.findAll();
      expect(all).toHaveLength(1);
      expect(all[0].sku.value).toBe('SKU-001');
      expect(all[0].mainImageUrl).toBe('https://cdn.example.com/1.jpg');
    });

    it('busca producto por SKU y guarda producto con imágenes', async () => {
      const p1 = new ProductEntity();
      p1.id = 'p-1';
      p1.sku = 'SKU-001';
      p1.name = 'Laptop';
      p1.description = 'Laptop Pro';
      p1.priceCents = 450000000;
      p1.isAvailable = true;
      p1.createdAt = new Date();
      p1.updatedAt = new Date();

      (mockProductRepo.findOne as jest.Mock).mockResolvedValue(p1);
      (mockImageRepo.find as jest.Mock).mockResolvedValue([]);

      const found = await repo.findBySku('sku-001');
      expect(found?.sku.value).toBe('SKU-001');
      expect(found?.mainImageUrl).toBeNull();

      (mockProductRepo.save as jest.Mock).mockResolvedValue(p1);
      (mockImageRepo.save as jest.Mock).mockResolvedValue([]);

      const saved = await repo.save(found!);
      expect(saved.id).toBe('p-1');
      expect(mockImageRepo.delete).toHaveBeenCalledWith({ productId: 'p-1' });
    });
  });

  describe('Catalog Use Cases & HTTP Controller', () => {
    let app: INestApplication;
    let products: Product[];
    let inventories: Map<string, Inventory>;

    beforeEach(async () => {
      products = [
        new Product({
          id: 'p-multi',
          sku: 'DJ-0001-MULTI',
          name: 'Audífonos Pro',
          description: 'Cancelación de ruido',
          priceCents: 50000000,
          isAvailable: true,
          images: [
            new ProductImage({
              id: 'i-1',
              productId: 'p-multi',
              url: 'https://cdn.example.com/a1.jpg',
              sortOrder: 0,
              isPrimary: true,
            }),
            new ProductImage({
              id: 'i-2',
              productId: 'p-multi',
              url: 'https://cdn.example.com/a2.jpg',
              sortOrder: 1,
              isPrimary: false,
            }),
          ],
        }),
        new Product({
          id: 'p-no-img',
          sku: 'DJ-0002-NOIMG',
          name: 'Cable USB-C',
          description: 'Sin imagen cargada',
          priceCents: 3500000,
          isAvailable: true,
          images: [],
        }),
        new Product({
          id: 'p-out',
          sku: 'DJ-0003-OUT',
          name: 'Monitor Agotado',
          description: 'Agotado temporalmente',
          priceCents: 90000000,
          isAvailable: true,
          images: [],
        }),
      ];

      inventories = new Map([
        [
          'p-multi',
          new Inventory({ productId: 'p-multi', onHand: 10, reserved: 2 }),
        ],
        [
          'p-no-img',
          new Inventory({ productId: 'p-no-img', onHand: 5, reserved: 0 }),
        ],
        [
          'p-out',
          new Inventory({ productId: 'p-out', onHand: 2, reserved: 2 }),
        ],
      ]);

      const inMemoryCatalogRepo = {
        findAll: async () => products,
        findBySku: async (sku: string) =>
          products.find((p) => p.sku.value === sku.trim().toUpperCase()) ??
          null,
        findById: async (id: string) =>
          products.find((p) => p.id === id) ?? null,
        findByIds: async (ids: string[]) =>
          products.filter((p) => ids.includes(p.id)),
        save: async (p: Product) => p,
      };

      const inMemoryInventoryRepo = {
        findByProductId: async (id: string) => inventories.get(id) ?? null,
        findByProductIds: async (ids: string[]) =>
          ids
            .map((id) => inventories.get(id))
            .filter((inv): inv is Inventory => Boolean(inv)),
        save: async (inv: Inventory) => inv,
      };

      const moduleFixture: TestingModule = await Test.createTestingModule({
        controllers: [CatalogController],
        providers: [
          { provide: CATALOG_REPOSITORY_PORT, useValue: inMemoryCatalogRepo },
          {
            provide: INVENTORY_REPOSITORY_PORT,
            useValue: inMemoryInventoryRepo,
          },
          ListCatalogProductsUseCase,
          GetProductDetailBySkuUseCase,
        ],
      }).compile();

      app = moduleFixture.createNestApplication();
      configureApp(app);
      await app.init();
    });

    afterEach(async () => {
      await app.close();
    });

    it('GET /api/catalog/products retorna listado público con disponibilidad e imagen principal o null', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/catalog/products')
        .expect(200);

      expect(res.body.items).toHaveLength(3);

      const multi = res.body.items.find(
        (i: { sku: string }) => i.sku === 'DJ-0001-MULTI',
      );
      expect(multi.availableUnits).toBe(8);
      expect(multi.isAvailable).toBe(true);
      expect(multi.mainImageUrl).toBe('https://cdn.example.com/a1.jpg');

      const noImg = res.body.items.find(
        (i: { sku: string }) => i.sku === 'DJ-0002-NOIMG',
      );
      expect(noImg.mainImageUrl).toBeNull();
      expect(noImg.isAvailable).toBe(true);

      const out = res.body.items.find(
        (i: { sku: string }) => i.sku === 'DJ-0003-OUT',
      );
      expect(out.availableUnits).toBe(0);
      expect(out.isAvailable).toBe(false);
    });

    it('GET /api/catalog/products/:sku retorna detalle con galería y 404 si el SKU no existe', async () => {
      const detailRes = await request(app.getHttpServer())
        .get('/api/catalog/products/DJ-0001-MULTI')
        .expect(200);

      expect(detailRes.body.sku).toBe('DJ-0001-MULTI');
      expect(detailRes.body.images).toHaveLength(2);
      expect(detailRes.body.images[0].isPrimary).toBe(true);

      const notFoundRes = await request(app.getHttpServer())
        .get('/api/catalog/products/SKU-NO-EXISTE')
        .expect(404);

      expect(notFoundRes.body.code).toBe('PRODUCT_NOT_FOUND');
    });
  });
});
