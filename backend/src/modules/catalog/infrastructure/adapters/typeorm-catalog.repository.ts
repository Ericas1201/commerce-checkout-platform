import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CatalogRepositoryPort } from '../../application/ports/catalog-repository.port';
import { Product } from '../../domain/product';
import { ProductImage } from '../../domain/product-image';
import { ProductImageEntity } from '../persistence/product-image.entity';
import { ProductEntity } from '../persistence/product.entity';

@Injectable()
export class TypeOrmCatalogRepository implements CatalogRepositoryPort {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepo: Repository<ProductEntity>,
    @InjectRepository(ProductImageEntity)
    private readonly imageRepo: Repository<ProductImageEntity>,
  ) {}

  async findAll(): Promise<Product[]> {
    const products = await this.productRepo.find({
      order: { name: 'ASC' },
    });

    if (products.length === 0) {
      return [];
    }

    const productIds = products.map((p) => p.id);
    const images = await this.imageRepo.find({
      where: { productId: In(productIds) },
      order: { sortOrder: 'ASC' },
    });

    const imagesByProductId = new Map<string, ProductImageEntity[]>();
    for (const img of images) {
      const list = imagesByProductId.get(img.productId) ?? [];
      list.push(img);
      imagesByProductId.set(img.productId, list);
    }

    return products.map((p) =>
      this.toDomain(p, imagesByProductId.get(p.id) ?? []),
    );
  }

  async findBySku(sku: string): Promise<Product | null> {
    const normalizedSku = sku.trim().toUpperCase();
    const entity = await this.productRepo.findOne({
      where: { sku: normalizedSku },
    });

    if (!entity) {
      return null;
    }

    const images = await this.imageRepo.find({
      where: { productId: entity.id },
      order: { sortOrder: 'ASC' },
    });

    return this.toDomain(entity, images);
  }

  async findById(id: string): Promise<Product | null> {
    const entity = await this.productRepo.findOne({ where: { id } });
    if (!entity) {
      return null;
    }

    const images = await this.imageRepo.find({
      where: { productId: entity.id },
      order: { sortOrder: 'ASC' },
    });

    return this.toDomain(entity, images);
  }

  async findByIds(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) {
      return [];
    }

    const products = await this.productRepo.find({
      where: { id: In(ids) },
    });

    if (products.length === 0) {
      return [];
    }

    const images = await this.imageRepo.find({
      where: { productId: In(ids) },
      order: { sortOrder: 'ASC' },
    });

    const imagesByProductId = new Map<string, ProductImageEntity[]>();
    for (const img of images) {
      const list = imagesByProductId.get(img.productId) ?? [];
      list.push(img);
      imagesByProductId.set(img.productId, list);
    }

    return products.map((p) =>
      this.toDomain(p, imagesByProductId.get(p.id) ?? []),
    );
  }

  async save(product: Product): Promise<Product> {
    const entity = new ProductEntity();
    entity.id = product.id;
    entity.sku = product.sku.value;
    entity.name = product.name;
    entity.description = product.description;
    entity.priceCents = product.priceCents;
    entity.isAvailable = product.isAvailable;

    const savedProduct = await this.productRepo.save(entity);

    // Reemplazo idempotente de imágenes
    await this.imageRepo.delete({ productId: savedProduct.id });

    const imageEntities: ProductImageEntity[] = product.images.map((img) => {
      const imgEntity = new ProductImageEntity();
      imgEntity.id = img.id;
      imgEntity.productId = savedProduct.id;
      imgEntity.url = img.url;
      imgEntity.sortOrder = img.sortOrder;
      imgEntity.isPrimary = img.isPrimary;
      return imgEntity;
    });

    const savedImages =
      imageEntities.length > 0 ? await this.imageRepo.save(imageEntities) : [];

    return this.toDomain(savedProduct, savedImages);
  }

  private toDomain(
    entity: ProductEntity,
    imageEntities: ProductImageEntity[],
  ): Product {
    const images = imageEntities.map(
      (img) =>
        new ProductImage({
          id: img.id,
          productId: img.productId,
          url: img.url,
          sortOrder: img.sortOrder,
          isPrimary: img.isPrimary,
        }),
    );

    return new Product({
      id: entity.id,
      sku: entity.sku,
      name: entity.name,
      description: entity.description,
      priceCents: entity.priceCents,
      isAvailable: entity.isAvailable,
      images,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }
}
