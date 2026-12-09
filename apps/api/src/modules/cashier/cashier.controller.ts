import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, ForbiddenException, Get, Header, Headers, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { validateId } from '../../domain/identifier';
import { PostgresProductImageRepository } from '../catalog/postgres-product-image-repository';
import { readProductImage } from '../catalog/product-image';
import { Customer } from '../customers/customer';
import { PostgresCustomerRepository } from '../customers/postgres-customer-repository';
import { PostgresInventoryRepository } from '../inventory/postgres-inventory-repository';
import { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PostgresPurchaseRepository } from '../purchases/postgres-purchase-repository';
import { PurchaseConfirmationService } from '../purchases/purchase-confirmation-service';
import { InsufficientStockError, PostgresSaleConfirmation, SaleConfirmationConflictError } from '../sales/postgres-sale-confirmation';
import { PostgresSaleRepository } from '../sales/postgres-sale-repository';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { cashierOperation, fields, found, lines, optionalText, text } from './cashier-http';
import { CashRegister, PaymentUnavailableError } from './cash-register';
import { CashSaleService } from './cash-sale-service';

@Controller('caja')
export class CashierController {
  private readonly sessions: PostgresStaffSessionRepository;
  private readonly inventory: PostgresInventoryRepository;
  private readonly customers: PostgresCustomerRepository;
  private readonly purchases: PostgresPurchaseRepository;
  private readonly confirmation: PurchaseConfirmationService;
  private readonly cashRegister: CashRegister;
  private readonly cashSales: CashSaleService;
  private readonly sales: PostgresSaleRepository;
  private readonly images: PostgresProductImageRepository;

  constructor(database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
    this.inventory = new PostgresInventoryRepository(database);
    this.customers = new PostgresCustomerRepository(database);
    this.purchases = new PostgresPurchaseRepository(database);
    this.confirmation = new PurchaseConfirmationService(this.inventory);
    this.cashRegister = new CashRegister(new PostgresPaymentSettingsRepository(database));
    this.cashSales = new CashSaleService(new PostgresSaleConfirmation(database));
    this.sales = new PostgresSaleRepository(database);
    this.images = new PostgresProductImageRepository(database);
  }

  @Get('resumen-ventas')
  @Header('Cache-Control', 'no-store')
  async salesSummary(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return this.sales.dailySummary(principal.businessId);
  }

  @Get('productos')
  @Header('Cache-Control', 'no-store')
  async products(@Headers('authorization') auth: unknown, @Query('after') after: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return cashierOperation(() => this.inventory.listStock(
      principal.businessId, optionalText(after) ?? null,
    ));
  }

  @Get('productos/:id/imagen')
  @Header('Cache-Control', 'no-store')
  async readImage(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return cashierOperation(async () => {
      const image = found(await this.images.find(principal.businessId, id));
      return { contentType: image.contentType, data: image.data.toString('base64') };
    });
  }

  @Put('productos/:id/imagen')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async saveImage(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    const input = fields(body, ['contentType', 'data']);
    await cashierOperation(async () => {
      const image = readProductImage(text(input.contentType), input.data);
      found(await this.images.save(principal.businessId, id, image) ? true : null);
    });
  }

  @Post('compras')
  @Header('Cache-Control', 'no-store')
  async purchase(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    const input = fields(body, ['purchaseId', 'date', 'paidAmount', 'dueDate', 'lines']);
    return cashierOperation(() => this.confirmation.confirm(principal, {
      purchaseId: text(input.purchaseId), date: text(input.date), paidAmount: text(input.paidAmount),
      dueDate: optionalText(input.dueDate),
      lines: lines(input.lines).map((line) => {
        const row = fields(line, ['productId', 'formatId', 'quantity', 'effectiveBaseQuantity', 'lineCost']);
        return {
          productId: text(row.productId), formatId: text(row.formatId), quantity: text(row.quantity),
          effectiveBaseQuantity: optionalText(row.effectiveBaseQuantity), lineCost: text(row.lineCost),
        };
      }),
    }));
  }

  @Get('compras/:id')
  @Header('Cache-Control', 'no-store')
  async readPurchase(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return cashierOperation(async () => found(await this.purchases.findById(principal.businessId, validateId(id))));
  }

  @Post('clientes')
  @Header('Cache-Control', 'no-store')
  async createCustomer(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    const input = fields(body, ['name', 'documentNumber', 'email', 'contact']);
    return cashierOperation(async () => customerResponse(await this.customers.create(
      principal.businessId, Customer.create(randomUUID(), {
        name: text(input.name), documentNumber: text(input.documentNumber),
        email: optionalText(input.email), contact: optionalText(input.contact),
      }),
    )));
  }

  @Get('clientes')
  @Header('Cache-Control', 'no-store')
  async findCustomers(
    @Headers('authorization') auth: unknown,
    @Query('documentNumber') document: unknown,
    @Query('after') after: unknown,
  ) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (document === undefined) {
      const page = await this.customers.list(principal.businessId, optionalText(after) ?? null);
      return { customers: page.customers.map(customerResponse), next: page.next };
    }
    return cashierOperation(async () => (
      await this.customers.findByDocumentNumber(principal.businessId, text(document))
    ).map(customerResponse));
  }

  @Get('clientes/:id')
  @Header('Cache-Control', 'no-store')
  async readCustomer(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return cashierOperation(async () => customerResponse(
      found(await this.customers.findById(principal.businessId, validateId(id))),
    ));
  }

  @Get('efectivo')
  @Header('Cache-Control', 'no-store')
  async readCash(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    const cash = await this.cashRegister.read(principal.businessId);
    return cash ? { method: cash.method, destination: cash.destination } : { available: false };
  }

  @Post('efectivo')
  @Header('Cache-Control', 'no-store')
  async enableCash(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    fields(body, []);
    return saleOperation(() => this.cashRegister.enable(principal.businessId));
  }

  @Get('medios-pago')
  @Header('Cache-Control', 'no-store')
  async paymentOptions(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return this.cashRegister.options(principal.businessId);
  }

  @Post('transferencia')
  @Header('Cache-Control', 'no-store')
  async enableTransfer(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    const input = fields(body, ['destinationId']);
    return saleOperation(() => this.cashRegister.enableTransfer(principal.businessId, text(input.destinationId)));
  }

  @Post('ventas')
  @Header('Cache-Control', 'no-store')
  async confirmSale(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    const input = fields(body, ['saleId', 'customerId', 'destinationId', 'lines']);
    return saleOperation(() => this.cashSales.confirm(principal, {
      saleId: text(input.saleId), customerId: text(input.customerId),
      destinationId: optionalText(input.destinationId),
      lines: lines(input.lines).map((value) => {
        const row = fields(value, ['productId', 'formatId', 'quantity', 'unitPrice', 'effectiveBaseQuantity']);
        return {
          productId: text(row.productId), formatId: text(row.formatId), quantity: text(row.quantity),
          unitPrice: text(row.unitPrice), effectiveBaseQuantity: optionalText(row.effectiveBaseQuantity),
        };
      }),
    }));
  }

  @Get('ventas/:id')
  @Header('Cache-Control', 'no-store')
  async readSale(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return cashierOperation(async () => found(await this.sales.findById(principal.businessId, validateId(id))));
  }
}

function customerResponse(customer: Customer) {
  return { id: customer.id, ...customer.profile };
}

async function saleOperation<T>(work: () => Promise<T>): Promise<T> {
  return cashierOperation(async () => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof PaymentUnavailableError || error instanceof InsufficientStockError
        || error instanceof SaleConfirmationConflictError) throw new ConflictException(error.message);
      throw error;
    }
  });
}
