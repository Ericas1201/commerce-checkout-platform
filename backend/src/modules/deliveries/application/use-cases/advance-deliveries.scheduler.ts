import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AdvanceDeliveriesUseCase } from './advance-deliveries.use-case';

@Injectable()
export class AdvanceDeliveriesScheduler
  implements OnModuleInit, OnModuleDestroy
{
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly advanceDeliveries: AdvanceDeliveriesUseCase) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.advanceDeliveries.execute();
    }, 60_000);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async tick(): Promise<void> {
    await this.advanceDeliveries.execute();
  }
}
