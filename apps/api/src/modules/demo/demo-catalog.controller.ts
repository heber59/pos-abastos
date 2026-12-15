import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException,
  Get, Headers, NotFoundException, Param, Post, Put, UnsupportedMediaTypeException,
} from '@nestjs/common';
import { CatalogRevisionConflictError, CatalogService, type CatalogPrincipal } from '../catalog/catalog-service';
import type { StoredProduct } from '../catalog/postgres-product-repository';
import type { Product, ProductConfiguration } from '../catalog/product';
import { createDemoProduct } from './demo-product';

const demoPrincipal: CatalogPrincipal = { role: 'administrator', businessId: 'negocio-demo' };

class DemoProductRepository {
  private readonly products = new Map<string, StoredProduct>();

  constructor() {
    const product = createDemoProduct();
    this.products.set(this.key(demoPrincipal.businessId, product.id), { product, revision: 1 });
  }

  list(businessId: string): StoredProduct[] {
    return [...this.products].filter(([key]) => key.startsWith(`${businessId}\0`))
      .map(([, item]) => item);
  }

  async create(businessId: string, product: Product): Promise<StoredProduct> {
    const item = { product, revision: 1 };
    this.products.set(this.key(businessId, product.id), item);
    return item;
  }

  async findById(businessId: string, id: string): Promise<StoredProduct | null> {
    return this.products.get(this.key(businessId, id)) ?? null;
  }

  async update(businessId: string, product: Product, revision: number): Promise<StoredProduct | null> {
    const key = this.key(businessId, product.id);
    if (this.products.get(key)?.revision !== revision) {
      return null;
    }
    const item = { product, revision: revision + 1 };
    this.products.set(key, item);
    return item;
  }

  private key(businessId: string, productId: string): string {
    return `${businessId}\0${productId}`;
  }
}

@Controller('demo/catalogo')
export class DemoCatalogController {
  private readonly repository = new DemoProductRepository();
  private readonly catalog = new CatalogService(this.repository);

  @Get()
  list() {
    return this.repository.list(demoPrincipal.businessId).map(toResponse);
  }

  @Post()
  async create(@Headers() headers: DemoHeaders, @Body() body: unknown) {
    assertServerJson(headers);
    const input = readConfiguration(body);
    try {
      return toResponse(await this.catalog.create(demoPrincipal, input.configuration));
    } catch (error) {
      throw mapCatalogError(error);
    }
  }

  @Put(':id')
  async edit(@Headers() headers: DemoHeaders, @Param('id') id: string, @Body() body: unknown) {
    assertServerJson(headers);
    const { configuration, revision } = readConfiguration(body);
    if (typeof revision !== 'number') {
      throw new BadRequestException('La revisión anterior debe ser un entero positivo');
    }
    try {
      const item = await this.catalog.edit(demoPrincipal, id, revision, configuration);
      if (!item) {
        throw new NotFoundException('El producto no existe');
      }
      return toResponse(item);
    } catch (error) {
      throw mapCatalogError(error);
    }
  }
}

type DemoHeaders = Record<string, string | string[] | undefined>;

function assertServerJson(headers: DemoHeaders) {
  const { host, origin, 'content-type': contentType } = headers;
  if (origin !== undefined || typeof host !== 'string' || !/^127\.0\.0\.1:\d+$/.test(host)) {
    throw new ForbiddenException('Usa la interfaz local para editar el catálogo');
  }
  if (typeof contentType !== 'string' || contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new UnsupportedMediaTypeException('Envía los datos como JSON');
  }
}

function readConfiguration(body: unknown): { configuration: ProductConfiguration; revision: unknown } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Envía los datos del producto');
  }
  const { name, baseUnit, formats, revision } = body as Partial<ProductConfiguration> & { revision?: unknown };
  if (typeof name !== 'string' || (baseUnit !== 'g' && baseUnit !== 'unit') || !Array.isArray(formats) ||
      formats.some((format) => !format || typeof format !== 'object' || Array.isArray(format))) {
    throw new BadRequestException('Indica nombre, unidad base y presentaciones válidas');
  }
  return { configuration: { name, baseUnit, formats }, revision };
}

function toResponse({ product, revision }: StoredProduct) {
  return { id: product.id, revision, ...product.configuration };
}

function mapCatalogError(error: unknown): unknown {
  if (error instanceof RangeError) {
    return new BadRequestException(error.message);
  }
  if (error instanceof CatalogRevisionConflictError) {
    return new ConflictException(error.message);
  }
  return error;
}
