import { Injectable } from '@nestjs/common';
import { DeliveryCreationPort } from '../../application/ports/delivery-creation.port';

/**
 * Implementación temporal hasta integrar el DeliveryModule real en la Fase 8.
 */
@Injectable()
export class NoopDeliveryCreationAdapter implements DeliveryCreationPort {
  async createForAcceptedOrder(): Promise<void> {
    return;
  }
}
