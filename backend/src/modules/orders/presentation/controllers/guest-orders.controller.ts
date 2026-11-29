import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { GetGuestOrderByTokenUseCase } from '../../application/services/get-guest-order-by-token.use-case';

@ApiTags('guest-orders')
@Controller('guest-orders')
export class GuestOrdersController {
  constructor(private readonly getGuestOrder: GetGuestOrderByTokenUseCase) {}

  @Get(':token')
  @ApiParam({
    name: 'token',
    description: 'Token firmado enviado al comprador invitado',
  })
  @ApiOperation({
    summary:
      'Consultar de forma segura una compra de invitado por token firmado',
  })
  async getByToken(@Param('token') token: string) {
    const result = await this.getGuestOrder.execute(token);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
}
