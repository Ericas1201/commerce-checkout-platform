import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { CartRepositoryPort } from '../../application/ports/cart-repository.port';
import { Cart, CartOwnerType, CartStatus } from '../../domain/cart';
import { CartItem } from '../../domain/cart-item';
import { CartItemEntity } from '../persistence/cart-item.entity';
import { CartEntity } from '../persistence/cart.entity';

@Injectable()
export class TypeOrmCartRepository implements CartRepositoryPort {
  constructor(
    @InjectRepository(CartEntity)
    private readonly cartRepo: Repository<CartEntity>,
    @InjectRepository(CartItemEntity)
    private readonly itemRepo: Repository<CartItemEntity>,
  ) {}

  async findById(id: string): Promise<Cart | null> {
    const entity = await this.cartRepo.findOne({ where: { id } });
    if (!entity) {
      return null;
    }

    const items = await this.itemRepo.find({ where: { cartId: id } });
    return this.toDomain(entity, items);
  }

  async findActiveByOwner(
    ownerId: string,
    ownerType: CartOwnerType,
  ): Promise<Cart | null> {
    if (ownerType === 'USER') {
      return this.findActiveByUser(ownerId);
    }
    return this.findActiveByGuest(ownerId);
  }

  async findActiveByUser(userId: string): Promise<Cart | null> {
    const entity = await this.cartRepo.findOne({
      where: {
        userId,
        guestSessionId: IsNull(),
        status: 'ACTIVE',
      },
    });

    if (!entity) {
      return null;
    }

    const items = await this.itemRepo.find({ where: { cartId: entity.id } });
    return this.toDomain(entity, items);
  }

  async findActiveByGuest(guestSessionId: string): Promise<Cart | null> {
    const entity = await this.cartRepo.findOne({
      where: {
        guestSessionId,
        userId: IsNull(),
        status: 'ACTIVE',
      },
    });

    if (!entity) {
      return null;
    }

    const items = await this.itemRepo.find({ where: { cartId: entity.id } });
    return this.toDomain(entity, items);
  }

  async save(cart: Cart, manager?: EntityManager): Promise<Cart> {
    const cartRepo = manager
      ? manager.getRepository(CartEntity)
      : this.cartRepo;
    const itemRepo = manager
      ? manager.getRepository(CartItemEntity)
      : this.itemRepo;

    const entity = new CartEntity();
    entity.id = cart.id;
    entity.userId = cart.userId;
    entity.guestSessionId = cart.guestSessionId;
    entity.status = cart.status;

    const savedCart = await cartRepo.save(entity);

    const savedItems: CartItemEntity[] = [];
    for (const item of cart.items) {
      const itemEntity = new CartItemEntity();
      itemEntity.id = item.id;
      itemEntity.cartId = savedCart.id;
      itemEntity.productId = item.productId;
      itemEntity.quantity = item.quantity;
      itemEntity.referencePriceCents = item.referencePriceCents;
      const savedItem = await itemRepo.save(itemEntity);
      savedItems.push(savedItem);
    }

    // Limpiar líneas removidas en base de datos (borrado físico exclusivo en cart_items)
    const currentItemIds = savedItems.map((i) => i.id);
    if (currentItemIds.length > 0) {
      await itemRepo
        .createQueryBuilder()
        .delete()
        .where('cart_id = :cartId AND id NOT IN (:...ids)', {
          cartId: savedCart.id,
          ids: currentItemIds,
        })
        .execute();
    } else {
      await itemRepo.delete({ cartId: savedCart.id });
    }

    return this.toDomain(savedCart, savedItems);
  }

  async deleteItem(itemId: string): Promise<void> {
    await this.itemRepo.delete({ id: itemId });
  }

  private toDomain(entity: CartEntity, items: CartItemEntity[]): Cart {
    const domainItems = items.map(
      (i) =>
        new CartItem({
          id: i.id,
          cartId: i.cartId,
          productId: i.productId,
          quantity: i.quantity,
          referencePriceCents: i.referencePriceCents,
          createdAt: i.createdAt,
          updatedAt: i.updatedAt,
        }),
    );

    return new Cart({
      id: entity.id,
      userId: entity.userId,
      guestSessionId: entity.guestSessionId,
      status: entity.status as CartStatus,
      items: domainItems,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }
}
