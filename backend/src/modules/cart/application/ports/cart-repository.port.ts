import { EntityManager } from 'typeorm';
import { Cart, CartOwnerType } from '../../domain/cart';

export const CART_REPOSITORY_PORT = Symbol('CART_REPOSITORY_PORT');

export interface CartRepositoryPort {
  findById(id: string): Promise<Cart | null>;
  findActiveByOwner(
    ownerId: string,
    ownerType: CartOwnerType,
  ): Promise<Cart | null>;
  findActiveByUser(userId: string): Promise<Cart | null>;
  findActiveByGuest(guestSessionId: string): Promise<Cart | null>;
  save(cart: Cart, manager?: EntityManager): Promise<Cart>;
  deleteItem(itemId: string): Promise<void>;
}
