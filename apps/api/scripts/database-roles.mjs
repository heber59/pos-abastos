import pg from 'pg';

const [, , action] = process.argv;
const roles = {
  pos_migrator: process.env.POS_DB_MIGRATOR_PASSWORD,
  pos_runtime: process.env.POS_DB_RUNTIME_PASSWORD,
  pos_provisioner: process.env.POS_DB_PROVISIONER_PASSWORD,
};
const insertable = [
  'catalog_products', 'customers', 'purchases', 'inventory_movements', 'payment_settings',
  'staff_memberships', 'business_branding', 'sales', 'sale_inventory_movements', 'sale_repayments',
  'staff_login_registry', 'staff_sessions', 'staff_credentials', 'staff_creation_events', 'catalog_product_images',
  'platform_operator_sessions', 'platform_businesses', 'platform_subscriptions', 'business_invitations', 'access_audit', 'sale_transfer_photos',
  'manual_stock_movements', 'business_audit',
  'warehouse_links', 'stock_transfers',
  'sale_returns', 'credit_losses', 'sale_cancellations', 'purchase_cancellations',
  'suppliers', 'loan_adjustments', 'business_loans', 'business_loan_repayments',
];
const readable = [...insertable, 'platform_operator'];
const views = ['loan_state', 'sale_net_totals', 'inventory_quantities', 'staff_accounts'];
// PostgreSQL exige UPDATE sobre al menos una columna para SELECT con bloqueo de fila.
const runtimeUpdates = {
  staff_credentials: ['receipt_description','display_name','profile_phone','profile_photo','verified_email','reset_hash','reset_email','reset_until','password_hash','password_salt'],
  catalog_products: ['code', 'archived_at', 'suspended', 'name', 'base_unit', 'formats', 'revision'],
  customers: ['name', 'document_number', 'email', 'contact', 'archived_at'],
  payment_settings: ['offer_sales_receipt', 'methods', 'destinations', 'revision'],
  business_branding: ['name', 'logo_reference', 'palette', 'revision'],
  sales: ['registered_at'],
  staff_memberships: ['active', 'seller_permissions'],
  staff_sessions: ['revoked_at'],
  catalog_product_images: ['content_type', 'data'],
  platform_operator: ['singleton'],
  platform_operator_sessions: ['revoked_at'],
  platform_subscriptions: ['monthly_fee_cop', 'expires_on', 'revision', 'updated_by', 'updated_at'],
  business_invitations: ['revoked_at', 'consumed_at'],
};
const triggerFunctions = [
  'log_business_change', 'log_staff_session',
  'reserve_staff_login', 'prevent_purchase_rewrite', 'prevent_inventory_movement_rewrite', 'prevent_sale_rewrite',
  'prevent_sale_repayment_rewrite', 'revoke_staff_sessions_on_deactivation',
  'prevent_staff_creation_event_rewrite', 'prevent_access_audit_rewrite',
];
const database = new pg.Client({ connectionTimeoutMillis: 10000 });

try {
  if (action !== 'bootstrap' && action !== 'grant') throw new Error();
  await database.connect();
  await database.query('BEGIN');
  await database.query('SELECT pg_advisory_xact_lock(1347375873)');

  if (action === 'bootstrap') {
    if (Object.values(roles).some((password) => !password || password.length < 16)
      || new Set([...Object.values(roles), process.env.PGPASSWORD]).size !== 4
      || Object.hasOwn(roles, process.env.PGUSER ?? '')) throw new Error();

    const memberships = await database.query(
      `SELECT 1 FROM pg_auth_members AS membership
       JOIN pg_roles AS role ON role.oid IN (membership.member, membership.roleid)
       WHERE role.rolname = ANY($1::text[]) LIMIT 1`,
      [Object.keys(roles)],
    );
    if (memberships.rowCount) throw new Error();

    await database.query("SET LOCAL password_encryption = 'scram-sha-256'");
    await database.query("SET LOCAL log_statement = 'none'");
    await database.query("SET LOCAL log_min_error_statement = 'panic'");
    for (const [role, password] of Object.entries(roles)) {
      const { rowCount } = await database.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [role]);
      const verb = rowCount ? 'ALTER' : 'CREATE';
      const literal = database.escapeLiteral(password);
      await database.query(`${verb} ROLE ${role} WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT PASSWORD ${literal}`);
    }

    await database.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
    await database.query('GRANT USAGE, CREATE ON SCHEMA public TO pos_migrator');
    await database.query('GRANT USAGE ON SCHEMA public TO pos_runtime, pos_provisioner');
    for (const table of [...readable, 'pos_schema_migrations']) {
      await database.query(`ALTER TABLE IF EXISTS public.${table} OWNER TO pos_migrator`);
    }
    for (const view of views) {
      await database.query(`ALTER VIEW IF EXISTS public.${view} OWNER TO pos_migrator`);
    }
    for (const name of triggerFunctions) {
      const { rows: [{ routine }] } = await database.query('SELECT to_regprocedure($1) AS routine', [`public.${name}()`]);
      if (routine) await database.query(`ALTER FUNCTION public.${name}() OWNER TO pos_migrator`);
    }
  } else {
    const tables = (names) => names.map((name) => `public.${name}`).join(', ');
    await database.query(`GRANT SELECT ON ${tables([...readable, ...views])} TO pos_runtime`);
    await database.query(`GRANT INSERT ON ${tables(insertable)} TO pos_runtime`);
    await database.query('GRANT DELETE ON public.sale_transfer_photos TO pos_runtime');
    await database.query(`REVOKE UPDATE ON ${tables(Object.keys(runtimeUpdates))} FROM pos_runtime`);
    for (const [table, columns] of Object.entries(runtimeUpdates)) {
      await database.query(`GRANT UPDATE (${columns.join(', ')}) ON public.${table} TO pos_runtime`);
    }
    await database.query('GRANT SELECT, INSERT ON public.platform_operator TO pos_provisioner');
    await database.query('GRANT UPDATE (password_salt, password_hash, revision) ON public.platform_operator TO pos_provisioner');
    await database.query('GRANT SELECT, UPDATE (revoked_at) ON public.platform_operator_sessions TO pos_provisioner');
  }

  await database.query('COMMIT');
  console.log(action === 'bootstrap' ? 'Roles PostgreSQL preparados' : 'Permisos PostgreSQL preparados');
} catch {
  console.error('No se pudieron preparar los roles o permisos de PostgreSQL. Verifica las credenciales, el esquema y la configuración.');
  process.exitCode = 1;
} finally {
  await database.end();
}
