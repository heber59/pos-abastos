import { BadRequestException, Controller, ForbiddenException, Get, Header, Headers, Query } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { readDate } from '../../domain/calendar-date';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';

const types = {
  cancelacion: 'Cancelaciones', devolucion: 'Devoluciones', venta: 'Ventas', foto: 'Fotos de ventas', correo: 'Recibos por correo',
  formato: 'Presentaciones', producto: 'Productos', imagen: 'Imágenes de productos',
  stock: 'Entradas y correcciones de stock', compra: 'Compras', cliente: 'Clientes',
  abono: 'Abonos', prestamo: 'Préstamos', personal: 'Personal', configuracion: 'Configuración',
  sesion: 'Sesiones', proveedor: 'Proveedores', cartera: 'Cartera',
};
const tipos = Object.entries(types).map(([id, label]) => ({ id, label }));

function filter(value: unknown, max = 128) {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\0')) {
    throw new BadRequestException('Filtro de actividad no válido');
  }
  return value.trim();
}

@Controller('auditoria')
export class BusinessAuditController {
  private readonly sessions: PostgresStaffSessionRepository;

  constructor(private readonly database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(
    @Headers('authorization') authorization: unknown, @Query('dia') date: unknown,
    @Query('tipo') type: unknown, @Query('identificacion') identification: unknown,
    @Query('producto') product: unknown, @Query('cursor') after: unknown,
  ) {
    const { principal } = await requireStaffSession(this.sessions, authorization);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    const day = filter(date, 10);
    const kind = filter(type);
    const cursor = filter(after, 19);
    if (kind && !Object.hasOwn(types, kind)) throw new BadRequestException('Actividad no válida');
    if (cursor && (!/^[1-9]\d*$/.test(cursor) || BigInt(cursor) > 9223372036854775807n)) {
      throw new BadRequestException('Página no válida');
    }
    if (day) {
      try {
        readDate(day, 'Día');
      } catch {
        throw new BadRequestException('Día no válido');
      }
    }
    const { rows } = await this.database.query(
      `WITH events AS (
         SELECT a.*, CASE WHEN a.kind='venta' AND n.pending>0 THEN 'prestamo'
           WHEN a.kind='compra' AND debt.settled_at IS NULL AND debt.purchase_id IS NOT NULL THEN 'cartera'
           WHEN a.kind='prestamo' AND debt.direction='received' THEN 'cartera'
           ELSE a.kind END AS category,
                CASE WHEN a.kind='venta' THEN coalesce(n.settled_at,a.occurred_at)
                     WHEN a.kind='compra' AND pc.purchase_id IS NULL THEN coalesce(debt.settled_at,a.occurred_at)
                     ELSE a.occurred_at END AS effective_at,
                n.net_total, CASE WHEN a.kind='compra' THEN pc.purchase_id IS NOT NULL ELSE n.cancelled END AS cancelled,
                CASE WHEN a.kind='compra' THEN a.entity_id ELSE pc.purchase_id END AS purchase_id,
                debt.loan_id, debt.counterparty
         FROM business_audit a
         LEFT JOIN purchase_cancellations pc ON a.kind IN ('compra','cancelacion') AND a.sale_id IS NULL
           AND pc.business_id=a.business_id AND pc.purchase_id=a.entity_id
         LEFT JOIN loan_state debt ON a.kind IN ('compra','prestamo') AND debt.business_id=a.business_id
           AND debt.loan_id=a.entity_id AND a.sale_id IS NULL
         LEFT JOIN sale_net_totals n ON a.kind='venta' AND n.business_id=a.business_id AND n.sale_id=a.sale_id
         WHERE a.business_id=$1
       ), page AS (
         SELECT a.*, CASE WHEN a.sale_id IS NOT NULL THEN c.document_number END AS identificacion, COALESCE(a.operator_login, u.login, a.actor_id) AS usuario
         FROM events a
         LEFT JOIN sales sale ON sale.business_id = a.business_id AND sale.sale_id = a.sale_id
         LEFT JOIN customers c ON c.business_id = a.business_id
           AND c.customer_id = CASE WHEN a.kind = 'cliente' THEN a.entity_id ELSE sale.customer_id END
         LEFT JOIN staff_accounts u ON u.business_id = a.business_id AND u.staff_id = a.actor_id
         WHERE a.business_id = $1
           AND ($2::bigint IS NULL OR a.event_id < $2)
           AND ($3::text IS NULL OR a.category = $3)
           AND ($4::date IS NULL OR (
             a.effective_at >= ($4::date::timestamp AT TIME ZONE 'America/Bogota') AND
             a.effective_at < (($4::date + 1)::timestamp AT TIME ZONE 'America/Bogota')))
           AND ($5::text IS NULL OR c.document_number = $5)
           AND ($6::text IS NULL OR a.product_id = $6
             OR EXISTS (SELECT 1 FROM sale_inventory_movements m WHERE m.business_id = $1
               AND m.sale_id = a.sale_id AND m.product_id = $6)
             OR (a.purchase_id IS NOT NULL AND EXISTS (SELECT 1 FROM inventory_movements m
               WHERE m.business_id = $1 AND m.purchase_id = a.purchase_id AND m.product_id = $6)))
         ORDER BY a.event_id DESC LIMIT 31
       )
       SELECT a.event_id::text AS id, a.effective_at AS at, a.usuario, a.identificacion, a.category AS tipo, a.loan_id AS "loanId", a.entity_id AS entidad,
              a.product_id AS "productoId", a.sale_id AS "ventaId", a.net_total::text AS total, a.cancelled AS cancelada,
              a.purchase_id AS "compraId",
              CASE WHEN a.cancelled AND a.kind='venta' THEN 'Importe original $' || s.total::text
                   WHEN a.kind = 'venta' THEN CASE WHEN a.category='prestamo' THEN 'Préstamo pendiente'
                     WHEN s.settlement_status='credit' THEN 'Venta a crédito finalizada' ELSE a.detail END || ' · ' || jsonb_array_length(s.lines)
                     || CASE WHEN jsonb_array_length(s.lines) = 1 THEN ' línea' ELSE ' líneas' END
                   WHEN a.kind = 'producto' THEN replace(a.detail, ', 1 presentaciones', ', 1 presentación')
                   WHEN a.kind = 'compra' AND a.loan_id IS NOT NULL THEN concat_ws(' · ', 'Compra a crédito', a.counterparty, a.detail)
                   WHEN a.kind = 'prestamo' AND a.counterparty IS NOT NULL THEN concat_ws(' · ',a.detail,a.counterparty)
                   WHEN a.kind = 'compra' THEN replace(a.detail, 'Compra de 1 líneas', 'Compra de 1 línea')
                   WHEN a.kind = 'personal' THEN concat_ws(' · ', a.detail, member.login)
                   ELSE a.detail END AS detalle,
              EXISTS (SELECT 1 FROM sale_transfer_photos p WHERE p.business_id = a.business_id
                AND p.sale_id = a.sale_id AND p.expires_at > clock_timestamp()) AS "photoAvailable"
       FROM page a
       LEFT JOIN sales s ON a.kind = 'venta' AND s.business_id = a.business_id AND s.sale_id = a.sale_id
       LEFT JOIN staff_accounts member ON a.kind = 'personal'
         AND member.business_id = a.business_id AND member.staff_id = a.entity_id
       ORDER BY a.event_id DESC`,
      [principal.businessId, cursor, kind, day, filter(identification), filter(product)],
    );
    return { items: rows.slice(0, 30), nextCursor: rows.length > 30 ? rows[29].id : null, tipos };
  }
}
