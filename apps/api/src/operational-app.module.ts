import { Module } from '@nestjs/common';
import { AppModule } from './app.module';
import { PostgresConnection } from './database/postgres-connection';
import { BusinessAuditController } from './modules/audit/business-audit.controller';
import { CatalogController } from './modules/catalog/catalog.controller';
import { CashierController, RECEIPT_EMAIL } from './modules/cashier/cashier.controller';
import { TransferPhotoRetention } from './modules/cashier/transfer-photo-retention';
import { smtpEmail } from './modules/email/smtp';
import { ManualStockController } from './modules/inventory/manual-stock.controller';
import { StockTransfersController } from './modules/transfers/stock-transfers.controller';
import { SaleReturnsController } from './modules/returns/sale-returns.controller';
import { CreditSalesController } from './modules/cashier/credit-sales.controller';
import { LoansController } from './modules/loans/loans.controller';
import { StaffAccessController } from './modules/staff/staff-access.controller';
import { PlatformController, PLATFORM_DELIVERY, PLATFORM_WEB_BASE } from './modules/platform/platform.controller';
import { smtpInvitationDelivery } from './modules/platform/smtp-invitation-delivery';

@Module({
  imports: [AppModule],
  controllers: [
    CatalogController, StaffAccessController, CashierController, ManualStockController,
    PlatformController, StockTransfersController, SaleReturnsController, CreditSalesController, LoansController, BusinessAuditController,
  ],
  providers: [
    PostgresConnection,
    TransferPhotoRetention,
    { provide: PLATFORM_WEB_BASE, useFactory: () => process.env.POS_PLATFORM_WEB_BASE },
    { provide: PLATFORM_DELIVERY, useFactory: () => smtpInvitationDelivery(process.env) },
    { provide: RECEIPT_EMAIL, useFactory: () => smtpEmail(process.env) },
  ],
})
export class OperationalAppModule {}
