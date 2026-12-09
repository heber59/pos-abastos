import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';

@Injectable()
export class TransferPhotoRetention implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;

  constructor(private readonly database: PostgresConnection) {}

  onModuleInit() {
    this.purge();
    this.timer = setInterval(() => this.purge(), 60_000).unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  private purge() {
    this.running ??= this.database.query('DELETE FROM sale_transfer_photos WHERE expires_at <= now()')
      .then(() => undefined)
      .catch(() => { Logger.warn('No se pudieron depurar las fotos de transferencias.', TransferPhotoRetention.name); })
      .finally(() => { this.running = undefined; });
  }
}
