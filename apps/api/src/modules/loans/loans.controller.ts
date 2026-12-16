import { Body, ConflictException, Controller, ForbiddenException, Get, Header, Headers, Param, Post, Query } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { cashierOperation, fields, found, optionalText, text } from '../cashier/cashier-http';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { processOrder, supplier } from './supplier-orders';
import { LoanConflictError, LoansRepository } from './loans-repository';

@Controller('prestamos')
export class LoansController {
  private readonly sessions: PostgresStaffSessionRepository;
  private readonly loans: LoansRepository;

  constructor(private readonly database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
    this.loans = new LoansRepository(database);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Headers('authorization') auth: unknown, @Query('after') after: unknown, @Query('direction') direction?: string) {
    const { businessId } = await this.administrator(auth);
    return cashierOperation(() => this.loans.list(businessId, optionalText(after), direction));
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const principal = await this.administrator(auth);
    const input = fields(body, ['loanId', 'direction', 'partyId', 'amount', 'date', 'dueDate', 'reference']);
    return loanOperation(() => this.loans.create(principal, {
      loanId: text(input.loanId), direction: text(input.direction),
      partyId: text(input.partyId), amount: text(input.amount), date: text(input.date),
      dueDate: optionalText(input.dueDate), reference: optionalText(input.reference),
    }));
  }

  @Get('proveedores')
  @Header('Cache-Control', 'no-store')
  async suppliers(@Headers('authorization') auth: unknown) {
    const { businessId } = await this.administrator(auth);
    return (await this.database.query(
      'SELECT supplier_id AS id,name,document_number AS "documentNumber",email,contact FROM suppliers WHERE business_id=$1 ORDER BY name,supplier_id',
      [businessId])).rows;
  }

  @Post('proveedores')
  async addSupplier(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const user = await this.administrator(auth);
    return cashierOperation(() => supplier(this.database, user, body));
  }

  @Post('pedidos')
  async order(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const user = await this.administrator(auth);
    return cashierOperation(() => processOrder(this.database, user, 'create', body));
  }

  @Post(':id/recibir')
  async receive(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const user = await this.administrator(auth);
    return cashierOperation(() => processOrder(this.database, user, 'receive', body, id));
  }

  @Post(':id/cierre')
  async close(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const user = await this.administrator(auth);
    return cashierOperation(() => processOrder(this.database, user, 'close', body, id));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async read(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { businessId } = await this.administrator(auth);
    return cashierOperation(async () => found(await this.loans.read(businessId, id)));
  }

  @Post(':id/abonos')
  @Header('Cache-Control', 'no-store')
  async repay(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const principal = await this.administrator(auth);
    const input = fields(body, ['repaymentId', 'amount', 'date']);
    return loanOperation(async () => found(await this.loans.repay(principal, id, {
      repaymentId: text(input.repaymentId), amount: text(input.amount), date: text(input.date),
    })));
  }

  private async administrator(auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return principal;
  }
}

function loanOperation<T>(work: () => Promise<T>) {
  return cashierOperation(async () => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof LoanConflictError) throw new ConflictException(error.message);
      throw error;
    }
  });
}
