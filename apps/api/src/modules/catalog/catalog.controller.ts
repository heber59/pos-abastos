import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get,
  Header, Headers, NotFoundException, Param, Post, Put,
} from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { auditedWrite } from '../../database/audited-write';
import { validateId } from '../../domain/identifier';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { requireStaffSession } from '../staff/http-staff-session';
import {
  CatalogAccessDeniedError, CatalogRevisionConflictError, CatalogService,
} from './catalog-service';
import { PostgresProductRepository, type StoredProduct } from './postgres-product-repository';
import type { ProductConfiguration, ProductFormat } from './product';

@Controller('catalogo/productos')
export class CatalogController {
  private readonly catalog: CatalogService;
  private readonly sessions: PostgresStaffSessionRepository;

  constructor(private readonly database: PostgresConnection) {
    this.catalog = new CatalogService(new PostgresProductRepository(database));
    this.sessions = new PostgresStaffSessionRepository(database);
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  async create(@Headers('authorization') authorization: unknown, @Body() body: unknown) {
    const principal = await this.requireCatalogAccess(authorization);
    try {
      const configuration = readConfiguration(readBody(body, false));
      return toResponse(await auditedWrite(this.database, principal, client =>
        new CatalogService(new PostgresProductRepository(client)).create(principal, configuration)));
    } catch (error) {
      throw asHttpError(error);
    }
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async directory(@Headers('authorization') auth: unknown) {
    const { businessId } = await this.requireCatalogAccess(auth);
    return (await this.database.query(
      `SELECT product_id AS id, name, revision, suspended, archived_at IS NOT NULL AS archived
       FROM catalog_products WHERE business_id = $1 ORDER BY name, product_id`, [businessId])).rows;
  }

  @Delete(':id')
  async archive(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() input: unknown) {
    return this.changeVisibility(auth, id, input, 'archive');
  }

  @Post(':id/restaurar')
  async restore(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() input: unknown) {
    return this.changeVisibility(auth, id, input, 'restore');
  }

  @Post(':id/suspender')
  async suspend(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() input: unknown) {
    return this.changeVisibility(auth, id, input, 'suspend');
  }

  @Post(':id/reactivar')
  async resume(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() input: unknown) {
    return this.changeVisibility(auth, id, input, 'resume');
  }

  private async changeVisibility(auth: unknown, id: string, input: unknown, operation: 'archive' | 'restore' | 'suspend' | 'resume') {
    const archive = operation === 'archive';
    const seasonal = operation === 'suspend' || operation === 'resume';
    const suspend = operation === 'suspend';
    const principal = await this.requireCatalogAccess(auth);
    if (!isRecord(input) || !Number.isSafeInteger(input.revision) || Object.keys(input).length !== 1) {
      throw new BadRequestException('Indica la revisión del producto');
    }
    const key = [principal.businessId, id];
    return auditedWrite(this.database, principal, async client => {
      const { rows: [product] } = await client.query(
        'SELECT name, revision, archived_at, suspended FROM catalog_products WHERE business_id=$1 AND product_id=$2 FOR NO KEY UPDATE',
        key);
      if (!product) throw new NotFoundException('El producto no existe');
      if (product.revision !== input.revision || Boolean(product.archived_at) !== (operation === 'restore')
        || (seasonal && product.suspended === suspend)) {
        throw new ConflictException('El producto cambió. Recarga la página antes de continuar.');
      }
      if (archive) {
        const { rows: [check] } = await client.query(
          `SELECT EXISTS (SELECT FROM inventory_quantities WHERE business_id=$1 AND product_id=$2
                         HAVING sum(quantity) <> 0) AS stock,
                  EXISTS (SELECT FROM loan_state WHERE business_id=$1 AND order_line->>'productId'=$2
                         AND NOT received AND remaining>0) AS waiting`, key);
        if (check.stock) throw new ConflictException('El producto aún tiene stock. Solo puedes eliminarlo con saldo cero.');
        if (check.waiting) throw new ConflictException('Hay un pedido por recibir. Resuélvelo primero en Cartera.');
      }
      await client.query(
        `UPDATE catalog_products SET archived_at=CASE WHEN $3 THEN clock_timestamp() END, suspended=$4, revision=revision+1
         WHERE business_id=$1 AND product_id=$2`, [...key, archive, suspend]);
      const detail = seasonal ? (suspend ? 'Suspendió la venta' : 'Reactivó la venta')
        : (archive ? 'Eliminó del catálogo' : 'Restauró en el catálogo');
      await client.query(
        `INSERT INTO business_audit (business_id,entity_id,product_id,actor_id,kind,detail)
         VALUES ($1,$2,$2,$3,'producto',$4)`, [...key, principal.staffId,
          detail + ' · ' + product.name]);
      return { id, archived: archive };
    });
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async findById(@Headers('authorization') authorization: unknown, @Param('id') id: string) {
    const principal = await this.requireCatalogAccess(authorization);
    try {
      return toResponse(await this.catalog.findById(principal, validateId(id)));
    } catch (error) {
      throw asHttpError(error);
    }
  }

  @Put(':id')
  @Header('Cache-Control', 'private, no-store')
  async edit(
    @Headers('authorization') authorization: unknown, @Param('id') id: string, @Body() body: unknown,
  ) {
    const principal = await this.requireCatalogAccess(authorization);
    try {
      const fields = readBody(body, true);
      const revision = fields.revision;
      if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1) {
        throw new RangeError('La revisión anterior debe ser un entero positivo');
      }
      return toResponse(await auditedWrite(this.database, principal, client =>
        new CatalogService(new PostgresProductRepository(client)).edit(
          principal, validateId(id), revision, readConfiguration(fields),
        )));
    } catch (error) {
      throw asHttpError(error);
    }
  }

  private async requireCatalogAccess(authorization: unknown) {
    const { principal } = await requireStaffSession(this.sessions, authorization, 'products');
    return principal;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readBody(body: unknown, edit: boolean): Record<string, unknown> {
  const fields = edit ? ['name', 'baseUnit', 'formats', 'revision'] : ['name', 'baseUnit', 'formats'];
  if (!isRecord(body) || Object.keys(body).some((field) => field !== 'code' && !fields.includes(field))) {
    throw new RangeError('Envía únicamente los datos del producto');
  }
  return body;
}

function readConfiguration({ code, name, baseUnit, formats }: Record<string, unknown>): ProductConfiguration {
  if (typeof name !== 'string' || (baseUnit !== 'g' && baseUnit !== 'unit') || !Array.isArray(formats)) {
    throw new RangeError('Indica nombre, unidad base y presentaciones válidas');
  }
  if (code !== undefined && typeof code !== 'string') throw new RangeError('Código inválido');
  return { ...(code !== undefined && { code }), name, baseUnit, formats: formats.map(readFormat) };
}

function readFormat(value: unknown): ProductFormat {
  if (!isRecord(value)) throw new RangeError('Indica una presentación válida');
  const { id, name, kind, saleEnabled, factorToBase } = value;
  const keys = ['id', 'name', 'kind', 'saleEnabled'];
  if (kind === 'fixed') keys.push('factorToBase');
  if (Object.keys(value).some((key) => !keys.includes(key))
    || typeof id !== 'string' || typeof name !== 'string'
    || typeof saleEnabled !== 'boolean') {
    throw new RangeError('Indica una presentación válida');
  }
  const fields = { id, name, saleEnabled };
  if (kind === 'fixed' && typeof factorToBase === 'string') return { ...fields, kind, factorToBase };
  if (kind === 'variable-weight') return { ...fields, kind };
  throw new RangeError('Indica el tipo y la equivalencia de la presentación');
}

function toResponse(stored: StoredProduct | null) {
  if (!stored) throw new NotFoundException('El producto no existe');
  return { id: stored.product.id, revision: stored.revision, ...stored.product.configuration };
}

function asHttpError(error: unknown): unknown {
  if (error instanceof RangeError) return new BadRequestException(error.message);
  if (error instanceof CatalogAccessDeniedError) return new ForbiddenException(error.message);
  if (error instanceof CatalogRevisionConflictError) return new ConflictException(error.message);
  if (error && typeof error === 'object' && 'code' in error && error.code === '23505'
    && 'constraint' in error && error.constraint === 'catalog_product_names_unique') {
    return new ConflictException('Ya existe un producto con ese nombre.');
  }
  if (error && typeof error === 'object' && 'code' in error && error.code === '23503') {
    return new ConflictException('La unidad base está vinculada a movimientos de inventario');
  }
  return error;
}
