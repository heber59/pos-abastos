import type { Pool } from 'pg';
import { PaymentSettings, type PaymentSettingsInput } from './payment-settings';

export type StoredPaymentSettings = {
  readonly settings: PaymentSettings;
  readonly revision: number;
};

type SettingsRow = {
  offer_sales_receipt: boolean;
  methods: PaymentSettingsInput['methods'];
  destinations: PaymentSettingsInput['destinations'];
  revision: number;
};

const SETTINGS_COLUMNS = 'offer_sales_receipt, methods, destinations, revision';

export class PostgresPaymentSettingsRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async create(businessId: string, settings: PaymentSettings): Promise<StoredPaymentSettings> {
    const { offerSalesReceipt, methods, destinations } = settings.configuration;
    const result = await this.database.query<SettingsRow>(
      `INSERT INTO payment_settings (business_id, offer_sales_receipt, methods, destinations)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)
       RETURNING ${SETTINGS_COLUMNS}`,
      [requireBusinessId(businessId), offerSalesReceipt, JSON.stringify(methods), JSON.stringify(destinations)],
    );
    return restoreSettings(result.rows[0]);
  }

  async findByBusiness(businessId: string, lockForPayment = false): Promise<StoredPaymentSettings | null> {
    const result = await this.database.query<SettingsRow>(
      `SELECT ${SETTINGS_COLUMNS} FROM payment_settings WHERE business_id = $1
       ${lockForPayment ? 'FOR SHARE' : ''}`,
      [requireBusinessId(businessId)],
    );
    const row = result.rows[0];
    return row ? restoreSettings(row) : null;
  }

  async replace(
    businessId: string,
    settings: PaymentSettings,
    expectedRevision: number,
  ): Promise<StoredPaymentSettings | null> {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) {
      throw new RangeError('La revisión anterior debe ser un entero positivo');
    }
    const { offerSalesReceipt, methods, destinations } = settings.configuration;
    const result = await this.database.query<SettingsRow>(
      `UPDATE payment_settings
       SET offer_sales_receipt = $2, methods = $3::jsonb,
           destinations = $4::jsonb, revision = revision + 1
       WHERE business_id = $1 AND revision = $5
         AND NOT EXISTS (
           SELECT 1 FROM jsonb_array_elements(payment_settings.destinations) AS existing(destination)
           WHERE NOT ($4::jsonb @> jsonb_build_array(
             jsonb_build_object('id', destination->'id', 'methodId', destination->'methodId')
           ))
         )
       RETURNING ${SETTINGS_COLUMNS}`,
      [
        requireBusinessId(businessId), offerSalesReceipt, JSON.stringify(methods),
        JSON.stringify(destinations), expectedRevision,
      ],
    );
    const row = result.rows[0];
    return row ? restoreSettings(row) : null;
  }
}

function requireBusinessId(businessId: string): string {
  if (
    typeof businessId !== 'string' ||
    businessId.length === 0 ||
    businessId !== businessId.trim()
  ) {
    throw new RangeError('Se requiere el identificador del negocio');
  }
  return businessId;
}

function restoreSettings(row: SettingsRow): StoredPaymentSettings {
  return {
    settings: PaymentSettings.create({
      offerSalesReceipt: row.offer_sales_receipt,
      methods: row.methods,
      destinations: row.destinations,
    }),
    revision: row.revision,
  };
}
