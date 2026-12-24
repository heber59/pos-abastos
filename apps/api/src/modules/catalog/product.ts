import { multiplyDecimals, readPositiveDecimal, writeDecimal } from '../../domain/decimal';

export type BaseUnit = 'g' | 'unit';
export type Operation = 'purchase' | 'sale';

type FormatConversion =
  | { readonly kind: 'fixed'; readonly factorToBase: string }
  | { readonly kind: 'variable-weight' };

export type ProductFormat = {
  readonly id: string;
  readonly name: string;
  readonly saleEnabled: boolean;
} & FormatConversion;

export type ProductConfiguration = {
  readonly code?: string;
  readonly name: string;
  readonly baseUnit: BaseUnit;
  readonly formats: readonly ProductFormat[];
};

export type MovementInput = {
  readonly operation: 'sale';
  readonly formatId: string;
  readonly quantity: string;
  readonly effectiveBaseQuantity?: string;
};

type MovementConversion =
  | { readonly kind: 'fixed'; readonly factorToBase: string }
  | { readonly kind: 'variable-weight'; readonly effectiveBaseQuantity: string };

export type MovementSnapshot = {
  readonly productId: string;
  readonly operation: Operation;
  readonly formatId: string;
  readonly formatName: string;
  readonly baseUnit: BaseUnit;
  readonly quantity: string;
  readonly normalizedQuantity: string;
} & MovementConversion;

export class Product {
  private constructor(
    readonly id: string,
    readonly configuration: ProductConfiguration,
  ) {}

  static create(id: string, configuration: ProductConfiguration): Product {
    return new Product(requiredText(id, 'Identificador del producto'), validate(configuration));
  }

  edit(updates: Partial<ProductConfiguration>): Product {
    return Product.create(this.id, { ...this.configuration, ...updates });
  }

  captureStock(unit: string, amount: string) {
    const { baseUnit } = this.configuration;
    const byWeight = baseUnit === 'g';
    if (unit !== (byWeight ? 'kg' : 'unit')) {
      throw new RangeError('La unidad de entrada no coincide con el producto. Actualiza el catálogo.');
    }
    const quantity = readPositiveDecimal(amount, 'Cantidad');
    const factorToBase = byWeight ? '1000' : '1';
    // Mismo esquema histórico, independiente de los empaques configurados para vender.
    return Object.freeze({
      productId: this.id, operation: 'purchase' as const, baseUnit,
      formatId: unit, formatName: byWeight ? 'Kilogramo' : 'Unidad',
      kind: 'fixed' as const, factorToBase, quantity: writeDecimal(quantity),
      normalizedQuantity: writeDecimal(multiplyDecimals(quantity, readPositiveDecimal(factorToBase, 'Factor'))),
    });
  }

  captureMovement(input: MovementInput): MovementSnapshot {
    if (input.operation !== 'sale') {
      throw new RangeError('Operación de catálogo inválida');
    }
    const format = this.configuration.formats.find(({ id }) => id === input.formatId);
    if (!format) {
      throw new RangeError('La presentación no pertenece al producto');
    }
    if (!format.saleEnabled) {
      throw new RangeError('La presentación no está habilitada para esta operación');
    }

    const quantity = readPositiveDecimal(input.quantity, 'Cantidad');
    const movement = {
      productId: this.id,
      operation: input.operation,
      formatId: format.id,
      formatName: format.name,
      baseUnit: this.configuration.baseUnit,
      quantity: writeDecimal(quantity),
    };

    if (format.kind === 'variable-weight') {
      if (input.effectiveBaseQuantity === undefined) {
        throw new RangeError('La presentación requiere el peso total efectivo');
      }
      const effectiveBaseQuantity = writeDecimal(
        readPositiveDecimal(input.effectiveBaseQuantity, 'Peso total efectivo'),
      );
      return Object.freeze({
        ...movement,
        kind: format.kind,
        effectiveBaseQuantity,
        normalizedQuantity: effectiveBaseQuantity,
      });
    }

    if (input.effectiveBaseQuantity !== undefined) {
      throw new RangeError('El peso efectivo solo aplica a presentaciones de peso variable');
    }

    const factor = readPositiveDecimal(format.factorToBase, 'Factor a unidad base');
    return Object.freeze({
      ...movement,
      kind: format.kind,
      factorToBase: format.factorToBase,
      normalizedQuantity: writeDecimal(multiplyDecimals(quantity, factor)),
    });
  }
}

function requiredText(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RangeError(`${field} es obligatorio`);
  }
  return value.trim();
}

function validate(configuration: ProductConfiguration): ProductConfiguration {
  const { baseUnit } = configuration;
  if (baseUnit !== 'g' && baseUnit !== 'unit') {
    throw new RangeError('La unidad base debe ser gramos o unidades');
  }

  const name = requiredText(configuration.name, 'Nombre del producto');
  const ids = new Set<string>();
  const formats = configuration.formats.map((format) => {
    const id = requiredText(format.id, 'Identificador de la presentación');
    if (ids.has(id)) {
      throw new RangeError('El identificador de la presentación ya existe en el producto');
    }
    ids.add(id);

    const { saleEnabled } = format;
    if (typeof saleEnabled !== 'boolean') {
      throw new RangeError('Se debe indicar si la presentación está habilitada');
    }
    const common = {
      id,
      name: requiredText(format.name, 'Nombre de la presentación'),
      saleEnabled,
    };

    if (format.kind === 'fixed') {
      const factor = readPositiveDecimal(format.factorToBase, 'Factor a unidad base');
      return Object.freeze({ ...common, kind: format.kind, factorToBase: writeDecimal(factor) });
    }
    if (format.kind === 'variable-weight' && baseUnit === 'g') {
      return Object.freeze({ ...common, kind: format.kind });
    }
    throw new RangeError('La presentación de peso variable requiere gramos como unidad base');
  });

  const code = configuration.code?.trim();
  if (code && (code.length > 64 || code.includes('\0'))) throw new RangeError('Código de producto inválido');
  return Object.freeze({ ...(code && { code }), name, baseUnit, formats: Object.freeze(formats) });
}
