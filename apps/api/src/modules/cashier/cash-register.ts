import type { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PaymentSettings, type PaymentDestination, type PaymentMethod } from '../payments/payment-settings';

export const cashIds = { methodId: 'efectivo', destinationId: 'caja-efectivo' } as const;
const cashMethod = { id: cashIds.methodId, name: 'Efectivo', requiresReference: false, requiresSupport: false };
const cashDestination = { id: cashIds.destinationId, methodId: cashMethod.id, name: 'Caja', active: true };
const transferMethod = { id: 'transferencia', name: 'Transferencia', requiresReference: false, requiresSupport: false };
const transferDestinations = [
  { id: 'breb', methodId: transferMethod.id, name: 'Bre-B', active: true },
  { id: 'nequi', methodId: transferMethod.id, name: 'Nequi', active: true },
];

export class PaymentUnavailableError extends Error {}

export class CashUnavailableError extends PaymentUnavailableError {
  constructor() {
    super('El negocio requiere una caja de efectivo activa');
    this.name = 'CashUnavailableError';
  }
}

export class CashRegister {
  constructor(private readonly repository: PostgresPaymentSettingsRepository) {}

  async read(businessId: string, lockForPayment = false) {
    return this.readPayment(businessId, cashIds.destinationId, lockForPayment);
  }

  async options(businessId: string) {
    const settings = (await this.repository.findByBusiness(businessId))?.settings;
    const transferOptions = transferDestinations.flatMap(({ id }) => {
      const payment = resolvePayment(settings, id);
      return payment ? [{ id, name: payment.destination.name }] : [];
    });
    return { cashAvailable: Boolean(resolvePayment(settings, cashIds.destinationId)), transferOptions };
  }

  async readPayment(businessId: string, destinationId: string, lockForPayment = false) {
    const settings = (await this.repository.findByBusiness(businessId, lockForPayment))?.settings;
    return resolvePayment(settings, destinationId);
  }

  async enable(businessId: string) {
    const connected = await this.read(businessId);
    if (connected) return { method: connected.method, destination: connected.destination };
    await this.enableOption(businessId, cashMethod, cashDestination, new CashUnavailableError());
    return { method: cashMethod, destination: cashDestination };
  }

  async enableTransfer(businessId: string, destinationId: string) {
    const destination = transferDestinations.find(({ id }) => id === destinationId);
    if (!destination) throw new RangeError('Selecciona Bre-B o Nequi');
    await this.enableOption(businessId, transferMethod, destination,
      new PaymentUnavailableError('No se pudo habilitar el destino de transferencia'));
    return this.options(businessId);
  }

  private async enableOption(
    businessId: string, method: PaymentMethod, destination: PaymentDestination,
    conflict: PaymentUnavailableError,
  ) {
    const existing = await this.repository.findByBusiness(businessId);
    const previous = existing?.settings.configuration;
    const existingMethod = previous?.methods.find(({ id }) => id === method.id);
    if (existingMethod && !matchesMethod(existingMethod, method)) throw conflict;
    const stored = existing?.settings.findDestination(destination.id);
    if (stored) {
      if (!stored.active || stored.methodId !== method.id) throw conflict;
      return;
    }
    const settings = PaymentSettings.create({
      offerSalesReceipt: previous?.offerSalesReceipt ?? false,
      methods: [...previous?.methods ?? [], ...(existingMethod ? [] : [method])],
      destinations: [...previous?.destinations ?? [], destination],
    });
    if (existing === null) await this.repository.create(businessId, settings);
    else if (await this.repository.replace(businessId, settings, existing.revision) === null) {
      throw conflict;
    }
  }
}

function matchesMethod(actual: PaymentMethod, expected: PaymentMethod) {
  return actual.name === expected.name && !actual.requiresReference && !actual.requiresSupport;
}

function resolvePayment(settings: PaymentSettings | undefined, destinationId: string) {
  const expected = destinationId === cashDestination.id ? cashMethod
    : transferDestinations.some(({ id }) => id === destinationId) ? transferMethod : null;
  if (!settings || !expected) return null;
  const method = settings.configuration.methods.find(({ id }) => id === expected.id);
  const destination = settings.findDestination(destinationId);
  if (!method || !matchesMethod(method, expected) || !destination?.active || destination.methodId !== method.id) {
    return null;
  }
  return { settings, method, destination };
}
