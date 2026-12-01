import { Module } from '@nestjs/common';
import { AppModule } from './app.module';
import { PostgresConnection } from './database/postgres-connection';
import { CatalogController } from './modules/catalog/catalog.controller';
import { StaffAccessController } from './modules/staff/staff-access.controller';

@Module({
  imports: [AppModule],
  controllers: [CatalogController, StaffAccessController],
  providers: [PostgresConnection],
})
export class OperationalAppModule {}
