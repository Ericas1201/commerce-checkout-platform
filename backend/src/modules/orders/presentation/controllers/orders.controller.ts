import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentActor,
  type CurrentActorInfo,
} from '../../../identity/presentation/guards/current-actor.decorator';
import { JwtPermissionsGuard } from '../../../identity/presentation/guards/jwt-permissions.guard';
import { RequirePermissions } from '../../../identity/presentation/guards/require-permissions.decorator';
import { GetOrderStatusUseCase } from '../../application/use-cases/get-order-status.use-case';
import { ListUserOrdersUseCase } from '../../application/use-cases/list-user-orders.use-case';

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtPermissionsGuard)
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly getOrderStatusUseCase: GetOrderStatusUseCase,
    private readonly listUserOrdersUseCase: ListUserOrdersUseCase,
  ) {}

  @Get()
  @RequirePermissions('ORDER_LIST_OWN')
  @ApiOperation({
    summary: 'Listar el historial privado de compras del usuario autenticado',
  })
  async listOrders(@CurrentActor() actor: CurrentActorInfo) {
    const result = await this.listUserOrdersUseCase.execute({
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  @Get(':orderId')
  @RequirePermissions('ORDER_READ_OWN')
  @ApiOperation({
    summary:
      'Consultar estado propio de compra, pago, reserva y entrega sin confirmar pagos pendientes',
  })
  async getOrder(
    @CurrentActor() actor: CurrentActorInfo,
    @Param('orderId') orderId: string,
  ) {
    const result = await this.getOrderStatusUseCase.execute({
      orderId,
      ownerId: actor.id,
      ownerType: actor.identityType,
    });
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
}
