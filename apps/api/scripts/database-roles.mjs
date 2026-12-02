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
  'staff_sessions', 'staff_credentials', 'staff_creation_events', 'catalog_product_images',
  'platform_operator_sessions', 'platform_businesses', 'business_invitations', 'access_audit',
];
const readable = [...insertable, 'platform_operator'];
const views = ['inventory_quantities'];
const triggerFunctions = [
  'prevent_purchase_rewrite', 'prevent_inventory_movement_rewrite', 'prevent_sale_rewrite',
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
    await database.query(`GRANT UPDATE ON ${tables([
      'catalog_products', 'payment_settings', 'business_branding', 'sales', 'staff_sessions',
      'catalog_product_images', 'platform_operator_sessions', 'business_invitations',
    ])} TO pos_runtime`);
    // PostgreSQL exige UPDATE sobre al menos una columna para SELECT ... FOR SHARE.
    await database.query('GRANT UPDATE (singleton) ON public.platform_operator TO pos_runtime');
    await database.query('GRANT UPDATE (active) ON public.staff_memberships TO pos_runtime');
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
