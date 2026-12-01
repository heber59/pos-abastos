import type { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PaymentSettings } from '../payments/payment-settings';

export const cashIds = { methodId: 'efectivo', destinationId: 'caja-efectivo' } as const;

export class CashUnavailableError extends Error {
  constructor() {
    super('El negocio requiere una caja de efectivo activa');
    this.name = 'CashUnavailableError';
  }
}

export class CashRegister {
  constructor(private readonly repository: PostgresPaymentSettingsRepository) {}

  async read(businessId: string, lockForPayment = false) {
    const stored = await this.repository.findByBusiness(businessId, lockForPayment);
    if (stored === null) return null;
    const { settings } = stored;
    const method = settings.configuration.methods.find(({ id }) => id === cashIds.methodId);
    const destination = settings.findDestination(cashIds.destinationId);
    if (!method || method.name !== 'Efectivo' || method.requiresReference || method.requiresSupport
      || !destination?.active || destination.methodId !== method.id) return null;
    return { settings, method, destination };
  }

  async enable(businessId: string) {
    const connected = await this.read(businessId);
    if (connected) return { method: connected.method, destination: connected.destination };
    const existing = await this.repository.findByBusiness(businessId);
    const previous = existing?.settings.configuration;
    if (previous?.methods.some(({ id }) => id === cashIds.methodId)
      || previous?.destinations.some(({ id }) => id === cashIds.destinationId)) {
      throw new CashUnavailableError();
    }
    const method = { id: cashIds.methodId, name: 'Efectivo', requiresReference: false, requiresSupport: false };
    const destination = { id: cashIds.destinationId, methodId: method.id, name: 'Caja', active: true };
    const settings = PaymentSettings.create({
      offerSalesReceipt: previous?.offerSalesReceipt ?? false,
      methods: [...previous?.methods ?? [], method],
      destinations: [...previous?.destinations ?? [], destination],
    });
    if (existing === null) await this.repository.create(businessId, settings);
    else if (await this.repository.replace(businessId, settings, existing.revision) === null) {
      throw new CashUnavailableError();
    }
    return { method, destination };
  }
}
