export type PaymentMethod = {
  readonly id: string;
  readonly name: string;
  readonly requiresReference: boolean;
  readonly requiresSupport: boolean;
};

export type PaymentDestination = {
  readonly id: string;
  readonly methodId: string;
  readonly name: string;
  readonly active: boolean;
};

export type PaymentSettingsInput = {
  readonly offerSalesReceipt: boolean;
  readonly methods: readonly PaymentMethod[];
  readonly destinations: readonly PaymentDestination[];
};

export class PaymentSettings {
  private constructor(readonly configuration: PaymentSettingsInput) {}

  static create(input: PaymentSettingsInput): PaymentSettings {
    if (typeof input.offerSalesReceipt !== 'boolean') {
      throw new RangeError('Indica si el negocio ofrece comprobante de venta');
    }

    const methodIds = new Set<string>();
    const methods = input.methods.map((method) => {
      const id = uniqueId(method.id, methodIds, 'medio de pago');
      if (typeof method.requiresReference !== 'boolean' || typeof method.requiresSupport !== 'boolean') {
        throw new RangeError('Indica si el medio de pago solicita referencia o soporte');
      }
      return Object.freeze({
        id,
        name: requiredText(method.name, 'Nombre del medio de pago'),
        requiresReference: method.requiresReference,
        requiresSupport: method.requiresSupport,
      });
    });

    const destinationIds = new Set<string>();
    const destinations = input.destinations.map((destination) => {
      const id = uniqueId(destination.id, destinationIds, 'destino');
      const methodId = requiredText(destination.methodId, 'Identificador del medio de pago');
      if (!methodIds.has(methodId)) {
        throw new RangeError('El destino debe pertenecer a un medio de pago configurado');
      }
      if (typeof destination.active !== 'boolean') {
        throw new RangeError('Indica si el destino está activo');
      }
      return Object.freeze({
        id,
        methodId,
        name: requiredText(destination.name, 'Nombre del destino'),
        active: destination.active,
      });
    });
    return new PaymentSettings(Object.freeze({
      offerSalesReceipt: input.offerSalesReceipt,
      methods: Object.freeze(methods),
      destinations: Object.freeze(destinations),
    }));
  }

  findDestination(destinationId: string): PaymentDestination | undefined {
    return this.configuration.destinations.find(({ id }) => id === destinationId);
  }

  inactivateDestination(destinationId: string): PaymentSettings {
    const destination = this.findDestination(destinationId);
    if (!destination) {
      throw new RangeError('El destino no está configurado');
    }
    if (!destination.active) {
      return this;
    }

    return PaymentSettings.create({
      ...this.configuration,
      destinations: this.configuration.destinations.map((item) =>
        item.id === destinationId ? { ...item, active: false } : item,
      ),
    });
  }

  selectForNewPayment(
    methodId: string,
    destinationId: string,
  ): { method: PaymentMethod; destination: PaymentDestination } {
    const method = this.configuration.methods.find(({ id }) => id === methodId);
    const destination = this.findDestination(destinationId);
    if (!method || !destination || destination.methodId !== method.id || !destination.active) {
      throw new RangeError('Selecciona un destino activo del medio de pago');
    }
    return { method, destination };
  }
}

function requiredText(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RangeError(`${field} es obligatorio`);
  }
  return value.trim();
}

function uniqueId(value: string, knownIds: Set<string>, entity: string): string {
  const id = requiredText(value, `Identificador de ${entity}`);
  if (knownIds.has(id)) {
    throw new RangeError(`Identificador de ${entity} duplicado`);
  }
  knownIds.add(id);
  return id;
}
