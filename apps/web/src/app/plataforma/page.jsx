import { BrandEditor } from './brand-editor';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { platformRequest, readPlatformSession } from '../../features/platform/server';
import { BusinessActions, LinkAccountForm, NewBusinessForm } from './forms';

const statuses = {
  active: 'Activo', accepted: 'Invitación aceptada', pending: 'Invitación pendiente',
  expired: 'Invitación vencida', revoked: 'Invitación revocada',
};
const dateTime = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });

async function list(path, filters, token) {
  const search = new URLSearchParams({ limit: '20' });
  for (const [key, value] of Object.entries(filters)) {
    if (value) search.set(key, value);
  }
  const response = await platformRequest(path + '?' + search, { token });
  if (response?.status === 401) redirect('/acceso');
  return response?.ok ? await response.json().catch(() => null) : null;
}

function Pager({ cursor, filters, cursorKey, anchor }) {
  const current = filters[cursorKey];
  if (!cursor && !current) return null;
  function href(next) {
    const nextFilters = { ...filters, [cursorKey]: next };
    const query = new URLSearchParams(Object.entries(nextFilters).filter(([, value]) => value));
    return '/plataforma' + (query.size ? '?' + query : '') + '#' + anchor;
  }
  return (
    <nav className="platform-pagination" aria-label={'Paginación de ' + anchor}>
      {current && <Link href={href('')}>Primera página</Link>}
      {cursor && <Link href={href(cursor)}>Siguiente página</Link>}
    </nav>
  );
}

export default async function PlatformPage({ searchParams }) {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  const { kind, cookie } = await readPlatformSession();
  if (kind === 'anonymous') redirect('/acceso');
  const query = await searchParams;
  const read = (key) => typeof query[key] === 'string' ? query[key] : '';
  const filters = { after: read('after'), before: read('before'), businessId: read('businessId') };
  const [businesses, audit] = kind === 'active' ? await Promise.all([
    list('negocios', { after: filters.after }, cookie.token),
    list('auditoria', { before: filters.before, businessId: filters.businessId }, cookie.token),
  ]) : [];
  return (
    <main className="page-content platform">
      <header className="platform-header">
        <h1>Plataforma</h1>
        {kind === 'active' && <Link className="platform-button" href="/plataforma/suscripciones">Clientes y suscripciones</Link>}
      </header>
      {kind !== 'active' ? <p role="status">El servicio de plataforma no está disponible. Recarga para reintentar.</p> : (
        <>
          <nav aria-label="Secciones de plataforma" className="platform-pagination">
            <a href="#negocios">Negocios</a><a href="#auditoria">Auditoría</a>
          </nav>
          <div className="platform-grid">
            <details className="demo-card">
              <summary>Nuevo negocio</summary>
              <p>Invita por correo a un nuevo administrador. Si ya tiene cuenta, abre su negocio en la lista.</p>
              <NewBusinessForm />
            </details>
            <details className="demo-card">
              <summary>Vincular cuenta existente</summary>
              <p>La persona conservará su contraseña y podrá entrar a ambos negocios.</p>
              <LinkAccountForm />
            </details>
            <section className="demo-card platform-businesses" aria-labelledby="negocios">
              <h2 id="negocios">Negocios</h2>
              {!businesses ? <p role="alert">No se pudo consultar el listado.</p>
                : businesses.items.length === 0 ? <p>No hay negocios en esta página.</p>
                  : <ul className="platform-rows">{businesses.items.map(({ businessId, businessName, status, administrators, activeSellers }) => (
                    <li key={businessId}>
                      <details>
                        <summary>{businessName} <span>· {statuses[status] ?? 'Estado desconocido'}</span></summary>
                        <dl className="platform-data">
                          <div><dt>Identificador</dt><dd>{businessId}</dd></div>
                          <div><dt>Administradores activos</dt><dd>{administrators.join(', ') || 'Ninguno'}</dd></div>
                          <div><dt>Vendedores activos</dt><dd>{activeSellers}</dd></div>
                        </dl>
                        <BrandEditor id={businessId} name={businessName} />
                        <BusinessActions id={businessId} status={status} administrators={administrators} />
                      </details>
                    </li>
                  ))}</ul>}
              <Pager cursor={businesses?.nextCursor} filters={filters} cursorKey="after" anchor="negocios" />
            </section>
          </div>
          <section className="demo-card" aria-labelledby="auditoria">
            <h2 id="auditoria">Auditoría de actividad</h2>
            <form action="/plataforma#auditoria" method="get" className="platform-form">
              {filters.after && <input type="hidden" name="after" value={filters.after} />}
              <label>Filtrar por identificador de negocio
                <input name="businessId" defaultValue={filters.businessId} maxLength={128} />
              </label>
              <button className="platform-button">Filtrar</button>
            </form>
            {!audit ? <p role="alert">No se pudo consultar la auditoría.</p>
              : audit.events.length === 0 ? <p>No hay eventos para este filtro.</p>
                : <ul className="platform-rows">{audit.events.map((event) => (
                  <li key={event.id}>
                    <time dateTime={event.occurredAt}>{dateTime.format(new Date(event.occurredAt))}</time>
                    <p>{event.actorKind === 'platform' ? 'Operador' : 'Personal'} ·
                      {' '}{event.action === 'confirm'
                        ? `${event.resource === 'purchase' ? 'Compra' : 'Venta'} confirmada · ${event.resourceId}`
                        : event.outcome === 'granted' ? 'Ingreso permitido' : 'Ingreso rechazado'}
                      {event.businessId && ' · ' + event.businessId}
                    </p>
                    {event.staffId && <p>Personal: {event.staffId}</p>}
                  </li>
                ))}</ul>}
            <Pager cursor={audit?.nextCursor} filters={filters} cursorKey="before" anchor="auditoria" />
          </section>
        </>
      )}
    </main>
  );
}
