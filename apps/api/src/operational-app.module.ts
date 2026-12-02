import { Module } from '@nestjs/common';
import { AppModule } from './app.module';
import { PostgresConnection } from './database/postgres-connection';
import { CatalogController } from './modules/catalog/catalog.controller';
import { CashierController } from './modules/cashier/cashier.controller';
import { StaffAccessController } from './modules/staff/staff-access.controller';
import { PlatformController, PLATFORM_WEB_BASE } from './modules/platform/platform.controller';

@Module({
  imports: [AppModule],
  controllers: [CatalogController, StaffAccessController, CashierController, PlatformController],
  providers: [PostgresConnection, { provide: PLATFORM_WEB_BASE, useFactory: () => process.env.POS_PLATFORM_WEB_BASE }],
})
export class OperationalAppModule {}
