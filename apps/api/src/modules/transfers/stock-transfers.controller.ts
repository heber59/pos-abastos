import { Body, ConflictException, Controller, ForbiddenException, Get, Header, Headers, Post } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import type { PoolClient } from 'pg';
import { multiplyDecimals, readPositiveDecimal, writeDecimal } from '../../domain/decimal';
import { cashierOperation, fields, text } from '../cashier/cashier-http';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';

// Se vincula por identidad de cuenta, incluso si existen usuarios homónimos.
const administrators = `
  FROM staff_accounts source JOIN staff_accounts target USING (account_business_id, account_staff_id)
  WHERE source.business_id = $1 AND source.staff_id = $2
    AND source.active AND target.active
    AND NOT EXISTS (SELECT 1 FROM staff_memberships m
      WHERE (m.business_id,m.staff_id) IN ((source.business_id,source.staff_id),(target.business_id,target.staff_id))
      AND m.role <> 'administrator' AND NOT coalesce('transfers'=ANY(m.seller_permissions),false))`;

@Controller('caja/traslados')
export class StockTransfersController {
  private readonly sessions: PostgresStaffSessionRepository;
  constructor(private readonly database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
  }

  private async admin(auth: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'transfers');
    return principal;
  }

  @Get('disponible')
  @Header('Cache-Control', 'no-store')
  async available(@Headers('authorization') auth: unknown) {
    const { businessId, staffId } = await this.admin(auth);
    const { rows } = await this.database.query(
      `SELECT EXISTS (SELECT 1 ${administrators} AND EXISTS (
        SELECT 1 FROM warehouse_links WHERE source_id=$1 AND destination_id=target.business_id
      )) AS enabled`, [businessId, staffId]);
    return rows[0];
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Headers('authorization') auth: unknown) {
    const { businessId, staffId } = await this.admin(auth);
    const { rows } = await this.database.query(
      `WITH authorized AS (SELECT target.business_id ${administrators})
       SELECT a.business_id AS id, COALESCE(b.name, p.name, a.business_id) AS name,
              EXISTS (SELECT 1 FROM warehouse_links WHERE destination_id = a.business_id AND source_id = $1) AS linked,
              EXISTS (SELECT 1 FROM warehouse_links WHERE destination_id = a.business_id) AS shop,
              EXISTS (SELECT 1 FROM warehouse_links WHERE source_id = a.business_id) AS warehouse,
              COALESCE(json_agg(json_build_object('id', c.product_id, 'name', c.name,
                'baseUnit', c.base_unit, 'quantity', trim_scale(COALESCE(q.balance, 0))::text)
                ORDER BY c.name, c.product_id) FILTER (WHERE c.product_id IS NOT NULL), '[]') AS products
       FROM authorized a
       LEFT JOIN business_branding b USING (business_id)
       LEFT JOIN platform_businesses p USING (business_id)
       LEFT JOIN catalog_products c ON c.business_id = a.business_id AND c.archived_at IS NULL AND
         (a.business_id = $1 OR EXISTS (SELECT 1 FROM warehouse_links WHERE destination_id = a.business_id AND source_id = $1))
       LEFT JOIN LATERAL (SELECT sum(quantity) AS balance FROM inventory_quantities
         WHERE business_id = a.business_id AND product_id = c.product_id) q ON true
       GROUP BY a.business_id, b.name, p.name ORDER BY name, a.business_id`,
      [businessId, staffId],
    );
    return { businessId, businesses: rows };
  }

  private async receiver(client: PoolClient, source: string, staffId: string, destination: string) {
    const access = await client.query(
      `SELECT m.staff_id, m.business_id FROM staff_memberships m
       JOIN (SELECT target.business_id, target.staff_id ${administrators}
             AND target.business_id IN ($1, $3)) a USING (business_id, staff_id)
       WHERE (m.role = 'administrator' OR 'transfers'=ANY(m.seller_permissions)) AND m.active ORDER BY m.business_id FOR SHARE OF m`,
      [source, staffId, destination],
    );
    const receiver = access.rows.find(row => row.business_id === destination)?.staff_id;
    if (access.rowCount !== 2 || !receiver) throw new ForbiddenException('Debes administrar ambos negocios');
    return receiver;
  }

  @Post('vinculos')
  @Header('Cache-Control', 'no-store')
  async link(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { businessId: source, staffId } = await this.admin(auth);
    const data = fields(body, ['source', 'destination']);
    const destination = text(data.destination);
    if (source !== text(data.source) || destination === source) throw new ConflictException('Revisa el origen y el destino');
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      const receiver = await this.receiver(client, source, staffId, destination);
      // Evita que vinculaciones simultáneas asignen roles opuestos al mismo negocio.
      await client.query(`SELECT pg_advisory_xact_lock(hashtextextended(id, 7126))
        FROM (SELECT unnest($1::text[]) AS id ORDER BY id) ids`, [[source, destination]]);
      const inverse = await client.query(
        'SELECT 1 FROM warehouse_links WHERE destination_id = $1 OR source_id = $2 LIMIT 1',
        [source, destination]);
      if (inverse.rowCount) throw new ConflictException('Revisa cuál negocio es bodega y cuál es tienda');
      const created = await client.query(
        `INSERT INTO warehouse_links (source_id, destination_id, source_actor, destination_actor)
         VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [source, destination, staffId, receiver]);
      if (created.rowCount) {
        await client.query(
          `INSERT INTO business_audit (business_id, actor_id, kind, entity_id, detail)
           VALUES ($1,$2,'stock',$3,$4), ($3,$5,'stock',$1,$6)`,
          [source, staffId, destination, 'Vinculó la tienda ' + destination, receiver, 'Vinculó la bodega ' + source]);
      }
      await client.query('COMMIT');
      return { source, destination };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Headers('authorization') auth: unknown, @Body() body: unknown) {
    const { businessId, staffId } = await this.admin(auth);
    const keys = ['source', 'destination', 'transferId', 'product', 'targetProduct', 'quantity', 'unit'];
    const data = fields(body, keys);
    const [source, destination, id, product, target, quantity, unit] = keys.map(key => text(data[key]));
    if (source !== businessId || destination === source) throw new ConflictException('Revisa los negocios del traslado');
    return cashierOperation(async () => {
      if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) throw new RangeError('Referencia inválida');
      if (unit !== 'kg' && unit !== 'unit') throw new RangeError('Unidad no disponible');
      const amount = readPositiveDecimal(quantity, 'Cantidad');
      const normalized = writeDecimal(unit === 'kg' ? multiplyDecimals(amount, { coefficient: 1000n, scale: 0 }) : amount);
      const base = unit === 'kg' ? 'g' : 'unit';
      const client = await this.database.connect();
      try {
        await client.query('BEGIN');
        const receiver = await this.receiver(client, source, staffId, destination);
        const link = await client.query('SELECT 1 FROM warehouse_links WHERE source_id = $1 AND destination_id = $2',
          [source, destination]);
        if (!link.rowCount) throw new ForbiddenException('Vincula la bodega con la tienda antes de trasladar');
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [source, 'transfer:' + id]);
        const args = [source, id, destination, staffId, receiver, product, target, base, normalized];
        const previous = await client.query(
          `SELECT (destination_id, source_actor, destination_actor, source_product, destination_product, base_unit, quantity)
            = ($3, $4, $5, $6, $7, $8, $9::numeric) AS matches
           FROM stock_transfers WHERE source_id = $1 AND transfer_id = $2`, args);
        if (previous.rowCount) {
          if (!previous.rows[0].matches) throw new ConflictException('Esta referencia ya se usó en otro traslado');
        } else {
          const products = await client.query(
            `SELECT business_id, name FROM catalog_products
             WHERE ((business_id = $1 AND product_id = $2) OR (business_id = $3 AND product_id = $4))
               AND archived_at IS NULL AND base_unit = $5 ORDER BY business_id FOR NO KEY UPDATE`,
            [source, product, destination, target, base],
          );
          const name = products.rows[0]?.name;
          if (products.rowCount !== 2 || name.trim().toLowerCase() !== products.rows[1].name.trim().toLowerCase()) {
            throw new ConflictException('Los dos productos deben tener el mismo nombre y unidad');
          }
          const enough = await client.query(
            `SELECT COALESCE(sum(quantity), 0) >= $3::numeric AS ok FROM inventory_quantities
             WHERE business_id = $1 AND product_id = $2`, [source, product, normalized]);
          if (!enough.rows[0].ok) throw new ConflictException('Stock insuficiente en el origen');
          await client.query(
            `INSERT INTO stock_transfers (source_id, transfer_id, destination_id, source_actor,
              destination_actor, source_product, destination_product, base_unit, quantity)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, args);
          const label = name + ' · ' + writeDecimal(amount) + (unit === 'kg' ? ' kg' : ' unidades') + ' · $0';
          await client.query(
            `INSERT INTO business_audit (business_id, actor_id, kind, entity_id, product_id, detail)
             VALUES ($1,$2,'stock',$3,$4,$5), ($6,$7,'stock',$3,$8,$9)`,
            [source, staffId, id, product, 'Traslado a ' + destination + ' · ' + label,
              destination, receiver, target, 'Traslado desde ' + source + ' · ' + label],
          );
        }
        await client.query('COMMIT');
        return { transferId: id };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    });
  }
}
