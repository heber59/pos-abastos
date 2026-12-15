import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get,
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
    const principal = await this.requireAdministrator(authorization);
    try {
      const configuration = readConfiguration(readBody(body, false));
      return toResponse(await auditedWrite(this.database, principal, client =>
        new CatalogService(new PostgresProductRepository(client)).create(principal, configuration)));
    } catch (error) {
      throw asHttpError(error);
    }
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async findById(@Headers('authorization') authorization: unknown, @Param('id') id: string) {
    const principal = await this.requireAdministrator(authorization);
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
    const principal = await this.requireAdministrator(authorization);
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

  private async requireAdministrator(authorization: unknown) {
    const { principal } = await requireStaffSession(this.sessions, authorization);
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return principal;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readBody(body: unknown, edit: boolean): Record<string, unknown> {
  const fields = edit ? ['name', 'baseUnit', 'formats', 'revision'] : ['name', 'baseUnit', 'formats'];
  if (!isRecord(body) || Object.keys(body).some((field) => !fields.includes(field))) {
    throw new RangeError('Envía únicamente los datos del producto');
  }
  return body;
}

function readConfiguration({ name, baseUnit, formats }: Record<string, unknown>): ProductConfiguration {
  if (typeof name !== 'string' || (baseUnit !== 'g' && baseUnit !== 'unit') || !Array.isArray(formats)) {
    throw new RangeError('Indica nombre, unidad base y presentaciones válidas');
  }
  return { name, baseUnit, formats: formats.map(readFormat) };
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
