import { Body, ConflictException, Controller, ForbiddenException, Get, Header, Headers, Param, Post } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { auditedWrite } from '../../database/audited-write';
import { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PostgresSaleRepaymentRepository, SaleRepaymentConflictError } from '../sales/postgres-sale-repayment-repository';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { CashRegister } from './cash-register';
import { cashierOperation, fields, found, text } from './cashier-http';

const creditQuery = `SELECT s.sale_id AS "saleId", c.name, c.document_number AS "identification",
  s.due_date::text AS "dueDate", n.net_total::text AS total, n.pending::text AS pending
  FROM sales s JOIN sale_net_totals n USING (business_id, sale_id)
  JOIN customers c USING (business_id, customer_id)
  WHERE s.business_id=$1 AND s.settlement_status='credit'`;

@Controller('caja/creditos')
export class CreditSalesController {
  constructor(private readonly db: PostgresConnection) {}

  private async staff(auth: unknown, admin = true) {
    const { principal } = await requireStaffSession(new PostgresStaffSessionRepository(this.db), auth, 'sales');
    if (admin && principal.role !== 'administrator') throw new ForbiddenException();
    return principal;
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Headers('authorization') auth: unknown) {
    const { businessId } = await this.staff(auth);
    const { rows } = await this.db.query(creditQuery + ' AND n.pending>0 ORDER BY s.due_date, s.sale_id', [businessId]);
    return rows;
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async history(@Headers('authorization') auth: unknown, @Param('id') saleId: string) {
    const { businessId } = await this.staff(auth, false);
    const { rows } = await this.db.query(`SELECT debt.*, COALESCE((
      SELECT json_agg(json_build_object('amount', r.amount::text, 'date', r.registered_at,
        'method', r.method_name) ORDER BY r.registered_at, r.repayment_id)
      FROM sale_repayments r WHERE r.business_id=$1 AND r.sale_id=$2
    ), '[]'::json) AS payments, (
      SELECT json_build_object('amount', l.amount::text, 'reason', l.reason, 'date', l.registered_at)
      FROM credit_losses l WHERE l.business_id=$1 AND l.sale_id=$2
    ) AS loss FROM (${creditQuery} AND s.sale_id=$2) debt`, [businessId, saleId]);
    return found(rows[0] ?? null);
  }

  @Post(':id/perdida')
  async closeLoss(@Headers('authorization') auth: unknown, @Param('id') saleId: string, @Body() body: unknown) {
    const actor = await this.staff(auth);
    const input = fields(body, ['reason', 'pending']);
    const reason = text(input.reason).trim();
    const pending = text(input.pending);
    return cashierOperation(() => auditedWrite(this.db, actor, async client => {
      if (!reason || reason.length > 300) throw new RangeError('Escribe el motivo, hasta 300 caracteres.');
      const keys = [actor.businessId, saleId];
      const locked = await client.query(`SELECT sale_id FROM sales WHERE business_id=$1 AND sale_id=$2
        AND settlement_status='credit' FOR NO KEY UPDATE`, keys);
      if (!locked.rowCount) throw new RangeError('Venta a crédito no disponible.');
      const prior = await client.query(`SELECT amount::text, reason FROM credit_losses
        WHERE business_id=$1 AND sale_id=$2`, keys);
      if (prior.rowCount && prior.rows[0].amount === pending && prior.rows[0].reason === reason) return { closed: true };
      const result = await client.query(`INSERT INTO credit_losses (business_id,sale_id,amount,reason,actor_id)
        SELECT business_id,sale_id,pending,$3,$4 FROM sale_net_totals
        WHERE business_id=$1 AND sale_id=$2 AND pending>0 AND pending::text=$5`,
        [...keys, reason, actor.staffId, pending]);
      if (!result.rowCount) throw new ConflictException('El saldo cambió. Actualiza antes de cerrar el préstamo.');
      return { closed: true };
    }));
  }

  @Post(':id/abonos')
  async pay(@Headers('authorization') auth: unknown, @Param('id') saleId: string, @Body() body: unknown) {
    const { businessId, staffId } = await this.staff(auth);
    const input = fields(body, ['amount', 'repaymentId']);
    return cashierOperation(async () => {
      const payment = await new CashRegister(new PostgresPaymentSettingsRepository(this.db)).read(businessId);
      if (!payment) throw new ConflictException('Habilita primero la caja de efectivo.');
      try {
        return await new PostgresSaleRepaymentRepository(this.db).register(businessId, saleId, {
          repaymentId: text(input.repaymentId), amount: text(input.amount),
          methodId: payment.method.id, methodName: payment.method.name,
          destinationId: payment.destination.id, destinationName: payment.destination.name,
        }, staffId);
      } catch (error) {
        if (error instanceof SaleRepaymentConflictError) throw new ConflictException(error.message);
        throw error;
      }
    });
  }
}
