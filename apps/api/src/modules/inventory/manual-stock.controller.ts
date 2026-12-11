import { Body, ConflictException, Controller, Get, Header, Headers, Param, Post, Put, Query } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { cashierOperation, fields, found, optionalText, text } from '../cashier/cashier-http';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { ManualStockService, StockEntryConflictError } from './manual-stock-service';

@Controller('caja/entradas-stock')
export class ManualStockController {
  private readonly sessions: PostgresStaffSessionRepository;
  private readonly stock: ManualStockService;

  constructor(database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
    this.stock = new ManualStockService(database);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Headers('authorization') auth: unknown, @Query('after') after: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'stock');
    return cashierOperation(() => this.stock.list(principal, optionalText(after) ?? null));
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'stock');
    const input = fields(body, ['entryId', 'productId', 'formatId', 'quantity']);
    return stockOperation(() => this.stock.create(principal, {
      entryId: text(input.entryId), productId: text(input.productId),
      formatId: text(input.formatId), quantity: text(input.quantity),
    }));
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  async correct(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'stock');
    const input = fields(body, ['correctionId', 'quantity', 'reason', 'revision']);
    return stockOperation(async () => found(await this.stock.correct(principal, id, {
      correctionId: text(input.correctionId), quantity: text(input.quantity),
      reason: text(input.reason), revision: input.revision,
    })));
  }
}

function stockOperation<T>(work: () => Promise<T>) {
  return cashierOperation(async () => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof StockEntryConflictError) throw new ConflictException(error.message);
      throw error;
    }
  });
}
