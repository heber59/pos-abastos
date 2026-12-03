import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class PostgresConnection extends Pool implements OnModuleDestroy {
  constructor() {
    super({ connectionTimeoutMillis: 5000 });
    const logger = new Logger(PostgresConnection.name);
    this.on('error', () => logger.warn('Una conexión a PostgreSQL se cerró inesperadamente'));
  }

  async onModuleDestroy(): Promise<void> {
    await this.end();
  }
}
