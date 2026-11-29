import { Order } from '../../../orders/domain/order';

export const DELIVERY_CREATION_PORT = Symbol('DELIVERY_CREATION_PORT');

export interface DeliveryCreationPort {
  createForAcceptedOrder(order: Order): Promise<void>;
}
