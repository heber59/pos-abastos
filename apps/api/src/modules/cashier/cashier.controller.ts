import { cancelSale, cancellationStatus } from '../sales/cancel-sale';
import { cancelPurchase, purchaseCancellationStatus } from '../purchases/cancel-purchase';
import { directoryPage } from '../directory-page';
import { randomUUID } from 'node:crypto';
import { BadGatewayException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Header, Headers, HttpCode, Inject, Optional, Param, Post, Put, Query, ServiceUnavailableException } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { auditedWrite } from '../../database/audited-write';
import { validateId } from '../../domain/identifier';
import { PostgresProductImageRepository } from '../catalog/postgres-product-image-repository';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
import { readProductImage } from '../catalog/product-image';
import { Customer } from '../customers/customer';
import { PostgresCustomerRepository } from '../customers/postgres-customer-repository';
import { validEmail, type SendEmail } from '../email/smtp';
import { PostgresInventoryRepository } from '../inventory/postgres-inventory-repository';
import { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PostgresPurchaseRepository } from '../purchases/postgres-purchase-repository';
import { PurchaseConfirmationService } from '../purchases/purchase-confirmation-service';
import { InsufficientStockError, PostgresSaleConfirmation, SaleConfirmationConflictError } from '../sales/postgres-sale-confirmation';
import { PostgresSaleRepository } from '../sales/postgres-sale-repository';
import { requireStaffSession } from '../staff/http-staff-session';
import { brandingResponse } from '../business/branding-http';
import { PostgresBusinessBrandingRepository } from '../business/postgres-business-branding-repository';
import { hasSellerPermission } from '../staff/seller-permissions';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { cashierOperation, fields, found, lines, optionalText, text } from './cashier-http';
import { CashRegister, PaymentUnavailableError } from './cash-register';
import { CashSaleService } from './cash-sale-service';
import { receiptEmail, receiptRows } from './receipt-email';

export const RECEIPT_EMAIL = Symbol('RECEIPT_EMAIL');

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
  private readonly catalog: PostgresProductRepository;

  constructor(private readonly database: PostgresConnection, @Optional() @Inject(RECEIPT_EMAIL) private readonly sendEmail?: SendEmail) {
    this.sessions = new PostgresStaffSessionRepository(database);
    this.inventory = new PostgresInventoryRepository(database);
    this.customers = new PostgresCustomerRepository(database);
    this.purchases = new PostgresPurchaseRepository(database);
    this.confirmation = new PurchaseConfirmationService(this.inventory);
    this.cashRegister = new CashRegister(new PostgresPaymentSettingsRepository(database));
    this.cashSales = new CashSaleService(new PostgresSaleConfirmation(database));
    this.sales = new PostgresSaleRepository(database);
    this.images = new PostgresProductImageRepository(database);
    this.catalog = new PostgresProductRepository(database);
  }

  @Get('marca')
  @Header('Cache-Control', 'no-store')
  async branding(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    const repository = new PostgresBusinessBrandingRepository(this.database);
    return brandingResponse(await repository.findByBusiness(principal.businessId));
  }

  @Get('resumen-ventas')
  @Header('Cache-Control', 'no-store')
  async salesSummary(@Headers('authorization') auth: unknown, @Query('periodo') period?: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return this.sales.dailySummary(principal.businessId, period);
  }

  @Get('productos')
  @Header('Cache-Control', 'no-store')
  async products(@Headers('authorization') auth: unknown, @Query('after') after: unknown, @Query('venta') sale?: string) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales', 'stock');
    return cashierOperation(() => this.inventory.listStock(
      principal.businessId, optionalText(after) ?? null, sale === '1',
    ));
  }

  @Get('productos/:id/imagen')
  @Header('Cache-Control', 'no-store')
  async readImage(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales', 'stock');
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
      found(await auditedWrite(this.database, principal, client =>
        new PostgresProductImageRepository(client).save(principal.businessId, id, image)) ? true : null);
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
        const row = fields(line, ['productId', 'unit', 'quantity', 'lineCost', 'loss', 'destination']);
        return {
          productId: text(row.productId), unit: text(row.unit), quantity: text(row.quantity), lineCost: text(row.lineCost),
          loss: optionalText(row.loss), destination: optionalText(row.destination),
        };
      }),
    }));
  }

  @Get('compras/:id')
  @Header('Cache-Control', 'no-store')
  async readPurchase(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return cashierOperation(async () => ({
      ...found(await this.purchases.findById(principal.businessId, validateId(id))),
      emailAvailable: Boolean(this.sendEmail),
      ...found((await this.database.query<{
        reference: string; balance: string | null; counterparty: string | null; email: string | null;
        repayments: { date: string; amount: string }[] | null; businessName: string;
      }>(
        `SELECT sup.email, COALESCE((SELECT name FROM business_branding WHERE business_id=$1),
          (SELECT name FROM platform_businesses WHERE business_id=$1), $1) AS "businessName",
          p.receipt_number::text AS reference, l.remaining::text AS balance, l.counterparty,
          (SELECT json_agg(json_build_object('date', r.repayment_date::text, 'amount', r.amount::text)
            ORDER BY r.repayment_date, r.repayment_id) FROM business_loan_repayments r
            WHERE r.business_id=p.business_id AND r.loan_id=l.loan_id) AS repayments
         FROM purchases p LEFT JOIN loan_state l USING (business_id,purchase_id)
         LEFT JOIN suppliers sup ON sup.business_id=p.business_id AND sup.supplier_id=l.supplier_id
         WHERE p.business_id=$1 AND p.purchase_id=$2`, [principal.businessId,id])).rows[0] ?? null),
      ...await purchaseCancellationStatus(this.database, principal.businessId, id),
    }));
  }

  @Post('compras/:id/correo')
  @HttpCode(204)
  async emailPurchase(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    fields(body, []);
    const { principal } = await requireStaffSession(this.sessions, auth);
    const data = await this.readPurchase(auth, id);
    if (data.cancellation || !validEmail(data.email ?? undefined) || !data.email)
      throw new ConflictException('Compra cancelada o sin correo de proveedor.');
    if (!this.sendEmail) throw new ServiceUnavailableException();
    const { purchase, businessName } = data;
    const names = await this.catalog.findNames(principal.businessId, purchase.lines.map(line => line.movement.productId));
    const text = [
      businessName, 'Compra del ' + purchase.date, 'Referencia: ' + data.reference, 'Proveedor: ' + data.counterparty,
      ...purchase.lines.map(({ movement: m, lineCost }) =>
        (names.get(m.productId) ?? m.productId) + ' · ' + m.quantity + ' × ' + m.formatName + ' · $ ' + lineCost),
      'Total COP $ ' + purchase.total, 'Pago inicial $ ' + purchase.payment.paidAmount,
      ...(data.repayments ?? []).map(r => 'Abono · ' + r.date + ' · $ ' + r.amount),
      'Saldo pendiente $ ' + (data.balance ?? purchase.payment.balance),
    ].join('\n');
    try {
      await this.sendEmail(data.email, 'AlPos · ' + businessName.replace(/[\r\n]/g, ' ') + ' · Factura de compra', text);
    } catch {
      throw new BadGatewayException('No se pudo enviar la compra.');
    }
    await this.database.query(
      `INSERT INTO business_audit (business_id, actor_id, kind, entity_id, detail)
       VALUES ($1,$2,'correo',$3,'Envió la compra por correo')`, [principal.businessId,principal.staffId,id]);
  }

  @Post('compras/:id/cancelar')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async cancelPurchase(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return cashierOperation(() => auditedWrite(this.database, principal,
      client => cancelPurchase(client, principal, validateId(id), body)));
  }

  @Post('clientes')
  @Header('Cache-Control', 'no-store')
  async createCustomer(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'customers');
    return cashierOperation(() => auditedWrite(this.database, principal, async client =>
      customerResponse(await new PostgresCustomerRepository(client).create(
        principal.businessId, readCustomerProfile(randomUUID(), body),
      ))));
  }

  @Put('clientes/:id')
  @Header('Cache-Control', 'no-store')
  async updateCustomer(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return cashierOperation(() => auditedWrite(this.database, principal, async client =>
      customerResponse(found(await new PostgresCustomerRepository(client).update(
        principal.businessId, readCustomerProfile(validateId(id), body),
      )))));
  }

  @Delete('clientes/:id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async archiveCustomer(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    await cashierOperation(() => auditedWrite(this.database, principal, async client =>
      found(await new PostgresCustomerRepository(client).archive(principal.businessId, validateId(id)) ? true : null)));
  }

  @Get('clientes')
  @Header('Cache-Control', 'no-store')
  async findCustomers(
    @Headers('authorization') auth: unknown,
    @Query('documentNumber') document: unknown,
    @Query('after') after: unknown,
    @Query('pagina') number?: unknown,
  ) {
    const { principal } = document === undefined
      ? await requireStaffSession(this.sessions, auth, 'customers')
      : await requireStaffSession(this.sessions, auth, 'customers', 'sales');
    if (document === undefined) {
      const page = await this.customers.list(principal.businessId, optionalText(after) ?? null, directoryPage(number, after));
      return { ...page, customers: page.customers.map(customerResponse) };
    }
    return cashierOperation(async () => {
      const matches = await this.customers.findByDocumentNumber(principal.businessId, text(document));
      return hasSellerPermission(principal, ['customers']) ? matches.map(customerResponse)
        : matches.map(({ id, profile }) => ({ id, name: profile.name }));
    });
  }

  @Get('clientes/:id')
  @Header('Cache-Control', 'no-store')
  async readCustomer(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'customers');
    return cashierOperation(async () => customerResponse(
      found(await this.customers.findById(principal.businessId, validateId(id))),
    ));
  }

  @Get('efectivo')
  @Header('Cache-Control', 'no-store')
  async readCash(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    const cash = await this.cashRegister.read(principal.businessId);
    return cash ? { method: cash.method, destination: cash.destination } : { available: false };
  }

  @Post('efectivo')
  @Header('Cache-Control', 'no-store')
  async enableCash(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    fields(body, []);
    return saleOperation(() => auditedWrite(this.database, principal, client =>
      new CashRegister(new PostgresPaymentSettingsRepository(client)).enable(principal.businessId)));
  }

  @Get('medios-pago')
  @Header('Cache-Control', 'no-store')
  async paymentOptions(@Headers('authorization') auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    return this.cashRegister.options(principal.businessId);
  }

  @Post('transferencia')
  @Header('Cache-Control', 'no-store')
  async enableTransfer(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    const input = fields(body, ['destinationId']);
    return saleOperation(() => auditedWrite(this.database, principal, client =>
      new CashRegister(new PostgresPaymentSettingsRepository(client)).enableTransfer(principal.businessId, text(input.destinationId))));
  }

  @Post('ventas')
  @Header('Cache-Control', 'no-store')
  async confirmSale(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    const input = fields(body, ['saleId', 'customerId', 'destinationId', 'lines', 'photo', 'dueDate', 'cashAmount', 'transferAmount']);
    return saleOperation(() => {
      const photo = input.photo === undefined ? undefined : fields(input.photo, ['contentType', 'data']);
      return this.cashSales.confirm(principal, {
        saleId: text(input.saleId), customerId: input.customerId === null ? null : text(input.customerId),
        destinationId: optionalText(input.destinationId),
        cashAmount: optionalText(input.cashAmount), transferAmount: optionalText(input.transferAmount),
        dueDate: optionalText(input.dueDate),
        photo: photo && readProductImage(text(photo.contentType), photo.data, 64),
        lines: lines(input.lines).map((value) => {
          const row = fields(value, ['productId', 'formatId', 'quantity', 'totalPrice', 'effectiveBaseQuantity']);
          return {
            productId: text(row.productId), formatId: text(row.formatId), quantity: text(row.quantity),
            totalPrice: text(row.totalPrice),
            effectiveBaseQuantity: optionalText(row.effectiveBaseQuantity),
          };
        }),
      });
    });
  }

  @Get('ventas/:id/foto')
  @Header('Cache-Control', 'private, no-store')
  async transferPhoto(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    return cashierOperation(async () => {
      const { rows } = await this.database.query<{ content_type: string; data: Buffer }>(
        `SELECT content_type, data FROM sale_transfer_photos
         WHERE business_id = $1 AND sale_id = $2 AND expires_at > clock_timestamp()`,
        [principal.businessId, validateId(id)],
      );
      const photo = found(rows[0] ?? null);
      return { contentType: photo.content_type, data: photo.data.toString('base64') };
    });
  }

  @Post('ventas/:id/cancelar')
  @HttpCode(200)
  async cancel(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    return cashierOperation(() => auditedWrite(this.database, principal,
      client => cancelSale(client, principal, validateId(id), body)));
  }

  @Get('ventas/:id')
  @Header('Cache-Control', 'no-store')
  async readSale(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    return cashierOperation(async () => {
      const { cancellation, cancellationBlock, canCancel } = await cancellationStatus(this.database, principal, validateId(id));
      const receipt = await this.readReceipt(principal.businessId, id, Boolean(cancellation));
      const photo = receipt.sale.payments.some(({ supportId }) => supportId);
      const available = photo && await this.database.query(
        `SELECT 1 FROM sale_transfer_photos WHERE business_id = $1 AND sale_id = $2 AND expires_at > clock_timestamp()`,
        [principal.businessId, id],
      );
      return { ...receipt, cancellation, cancellationBlock, canCancel, emailAvailable: Boolean(this.sendEmail && receipt.email), photoAvailable: Boolean(available && available.rowCount) };
    });
  }

  @Get('ventas')
  @Header('Cache-Control', 'no-store')
  async salesHistory(@Headers('authorization') auth: unknown, @Query('after') after: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return cashierOperation(() => this.sales.recent(principal.businessId, optionalText(after) ?? null));
  }

  @Post('ventas/:id/correo')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async emailReceipt(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    fields(body, []);
    await cashierOperation(async () => {
      const receipt = await this.readReceipt(principal.businessId, id);
      if ((await cancellationStatus(this.database, principal, id)).cancellation)
        throw new ConflictException('La venta está cancelada.');
      if (!receipt.email) throw new ConflictException('El cliente no tiene un correo válido registrado.');
      if (!this.sendEmail) throw new ServiceUnavailableException('El envío de correos no está configurado.');
      try {
        await this.sendEmail(receipt.email, 'AlPos · ' + receipt.ticket[0].text.replace(/[\r\n]/g, ' ') + ' · Factura de venta', receiptEmail(receipt.ticket));
      } catch {
        throw new BadGatewayException('No se pudo enviar el recibo.');
      }
      await this.database.query(
        `INSERT INTO business_audit (business_id, actor_id, kind, entity_id, sale_id, detail)
         VALUES ($1, $2, 'correo', $3, $3, 'Envió el recibo de venta por correo')`,
        [principal.businessId, principal.staffId, id],
      );
    });
  }

  private async readReceipt(businessId: string, id: string, cancelled = false) {
    const receipt = found(await this.sales.findById(businessId, validateId(id)));
    const ids = [...new Set(receipt.sale.lines.filter(({ productName }) => !productName)
      .map(({ movement }) => movement.productId))];
    const [customer, names, business, statement] = await Promise.all([
      receipt.sale.customerId === null ? null : this.customers.findById(businessId, receipt.sale.customerId, { includeArchived: true }),
      this.catalog.findNames(businessId, ids),
      this.database.query<{ name: string }>(
        `SELECT COALESCE((SELECT name FROM business_branding WHERE business_id = $1),
                         (SELECT name FROM platform_businesses WHERE business_id = $1), $1) AS name`, [businessId]),
      this.database.query<{
        reference: string; pending: string; net: string;
        payments: { amount: string; method: string; date: string }[];
        loss: { amount: string; reason: string } | null;
      }>(`SELECT s.receipt_number::text AS reference, trim_scale(n.pending)::text AS pending,
          trim_scale(n.net_total)::text AS net, COALESCE((
            SELECT json_agg(json_build_object('amount',trim_scale(r.amount)::text,'method',r.method_name,
              'date',r.registered_at) ORDER BY r.registered_at, r.repayment_id)
            FROM sale_repayments r WHERE r.business_id=$1 AND r.sale_id=$2
          ), '[]'::json) AS payments,
          (SELECT json_build_object('amount',l.amount::text,'reason',l.reason)
           FROM credit_losses l WHERE l.business_id=$1 AND l.sale_id=$2) AS loss
        FROM sales s JOIN sale_net_totals n USING (business_id,sale_id)
        WHERE s.business_id=$1 AND s.sale_id=$2`, [businessId,id]),
    ]);
    const email = customer?.profile.email;
    const details = {
      ...receipt,
      sale: {
        ...receipt.sale,
        lines: receipt.sale.lines.map((line) => ({
          ...line, productName: line.productName ?? names.get(line.movement.productId) ?? line.movement.productId,
        })),
      },
      customerName: receipt.sale.customerId === null ? 'Venta rápida' : customer?.profile.name ?? 'Cliente',
      email: validEmail(email) ? email : null,
    };
    return { ...details, ticket: receiptRows({ ...details, ...found(statement.rows[0] ?? null) }, business.rows[0].name, cancelled) };
  }
}

function customerResponse(customer: Customer) {
  return { id: customer.id, ...customer.profile };
}

function readCustomerProfile(id: string, body: unknown) {
  const input = fields(body, ['name', 'documentNumber', 'email', 'contact']);
  const documentNumber = optionalText(input.documentNumber)?.trim();
  const email = optionalText(input.email)?.trim();
  if (!documentNumber || !/^[\p{L}\p{Nd}]+$/u.test(documentNumber)) throw new RangeError('La identificación solo admite letras y números.');
  if (email && !validEmail(email)) throw new RangeError('Escribe un correo válido.');
  return Customer.create(id, { name: text(input.name), documentNumber, email, contact: optionalText(input.contact) });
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
