import { randomUUID } from 'node:crypto';
import { Body, Controller, ForbiddenException, Get, Header, Headers, Param, Post, Query } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { validateId } from '../../domain/identifier';
import { Customer } from '../customers/customer';
import { PostgresCustomerRepository } from '../customers/postgres-customer-repository';
import { PostgresInventoryRepository } from '../inventory/postgres-inventory-repository';
import { PostgresPurchaseRepository } from '../purchases/postgres-purchase-repository';
import { PurchaseConfirmationService } from '../purchases/purchase-confirmation-service';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { cashierOperation, fields, found, lines, optionalText, text } from './cashier-http';

@Controller('caja')
export class CashierController {
  private readonly sessions: PostgresStaffSessionRepository;
  private readonly inventory: PostgresInventoryRepository;
  private readonly customers: PostgresCustomerRepository;
  private readonly purchases: PostgresPurchaseRepository;
  private readonly confirmation: PurchaseConfirmationService;

  constructor(database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
    this.inventory = new PostgresInventoryRepository(database);
    this.customers = new PostgresCustomerRepository(database);
    this.purchases = new PostgresPurchaseRepository(database);
    this.confirmation = new PurchaseConfirmationService(this.inventory);
  }

  @Get('productos')
  @Header('Cache-Control', 'no-store')
  async products(@Headers('authorization') auth: unknown, @Query('after') after: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    return cashierOperation(() => this.inventory.listStock(
      principal.businessId, optionalText(after) ?? null,
    ));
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
  async findCustomers(@Headers('authorization') auth: unknown, @Query('documentNumber') document: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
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
}

function customerResponse(customer: Customer) {
  return { id: customer.id, ...customer.profile };
}
