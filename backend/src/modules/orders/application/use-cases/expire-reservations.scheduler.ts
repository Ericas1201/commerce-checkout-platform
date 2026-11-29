import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ExpireReservationsUseCase } from './expire-reservations.use-case';

@Injectable()
export class ExpireReservationsScheduler
  implements OnModuleInit, OnModuleDestroy
{
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly expireReservations: ExpireReservationsUseCase) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.expireReservations.execute();
    }, 60_000);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async tick(): Promise<void> {
    await this.expireReservations.execute();
  }
}
