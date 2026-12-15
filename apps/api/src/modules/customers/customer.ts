export type CustomerProfile = {
  readonly name: string;
  readonly documentNumber: string;
  readonly email?: string;
  readonly contact?: string;
};

export class Customer {
  private constructor(
    readonly id: string,
    readonly profile: CustomerProfile,
  ) {}

  static create(id: string, profile: CustomerProfile): Customer {
    return new Customer(requiredText(id, 'Identificador del cliente'), Object.freeze({
      name: requiredText(profile.name, 'Nombre'),
      documentNumber: normalizeDocumentNumber(profile.documentNumber),
      email: optionalText(profile.email, 'Correo'),
      contact: optionalText(profile.contact, 'Contacto'),
    }));
  }
}

export function normalizeDocumentNumber(documentNumber: string): string {
  return requiredText(documentNumber, 'Identificación');
}

function requiredText(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RangeError(`${field} debe ser texto y es obligatorio`);
  }
  return value.trim();
}

function optionalText(value: string | undefined, field: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new RangeError(`${field} debe ser texto`);
  }
  return value.trim() || undefined;
}
