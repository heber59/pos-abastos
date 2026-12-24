import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { platformRequest, readPlatformSession } from '../../../features/platform/server';
import { PlatformForm } from '../forms';
import { saveSubscription } from '../actions';

const statusLabels = {
  active: 'Vigente', due: 'Por vencer', expired: 'Vencida', unconfigured: 'Sin configurar',
};
const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const formatMoney = (amount) => pesos.format(amount);
const formatDate = (date) => date ? date.split('-').reverse().join('/') : 'Sin fecha';

export default async function SubscriptionsPage({ searchParams }) {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  const { kind, cookie } = await readPlatformSession();
  if (kind === 'anonymous') redirect('/acceso');
  const query = await searchParams;
  const read = (key) => typeof query[key] === 'string' ? query[key] : '';
  const after = read('after');
  const q = read('q').trim().slice(0, 128);
  const status = Object.hasOwn(statusLabels, read('status')) ? read('status') : '';
  const params = new URLSearchParams({ limit: '20' });
  if (after) params.set('after', after);
  if (q) params.set('q', q);
  if (status) params.set('status', status);
  const response = kind === 'active' ? await platformRequest('suscripciones?' + params, { token: cookie.token }) : null;
  if (response?.status === 401) redirect('/acceso');
  const data = response?.ok ? await response.json().catch(() => null) : null;
  function href(cursor) {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (status) next.set('status', status);
    if (cursor) next.set('after', cursor);
    return '/plataforma/suscripciones' + (next.size ? '?' + next : '');
  }
  return (
    <main className="page-content platform subscription-page">
      <header className="platform-header">
        <div><p className="subscription-eyebrow">Operador / Gestión comercial</p><h1>Clientes y suscripciones</h1>
          <p>Revisa tus ingresos pactados y renueva las fechas de tus negocios.</p></div>
        <Link className="platform-button" href="/plataforma">Volver a Plataforma</Link>
      </header>
      {!data ? <p role="alert">No se pudieron consultar las suscripciones. Recarga para reintentar.</p> : (
        <>
          <dl className="subscription-summary" aria-label="Resumen de suscripciones">
            <div><dt>Negocios</dt><dd>{data.summary.total}</dd><small>{data.summary.active} vigentes · {data.summary.unconfigured} sin configurar</small></div>
            <div className="subscription-revenue"><dt>Mensualidad total vigente</dt><dd>{formatMoney(data.summary.monthlyFeeCop)}</dd><small>COP / mes · valor pactado, no recaudo</small></div>
            <div><dt>Próximos 7 días</dt><dd>{data.summary.due}</dd><small>{data.summary.expired} suscripciones vencidas</small></div>
          </dl>
          <section className="subscription-sheet" aria-labelledby="subscription-list">
            <div className="subscription-toolbar">
              <div><h2 id="subscription-list">Negocios</h2><p>Vencer no suspende el acceso.</p></div>
              <form action="/plataforma/suscripciones" method="get" className="subscription-filter platform-form">
                <label>Buscar negocio<input name="q" type="search" defaultValue={q} maxLength={128} placeholder="Nombre o identificador" /></label>
                <label>Estado<select name="status" defaultValue={status}><option value="">Todos</option>
                  {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                <button className="mode-button">Filtrar</button>
                {(q || status) && <Link className="platform-button" href="/plataforma/suscripciones">Limpiar</Link>}
              </form>
            </div>
            {data.items.length === 0 ? <p className="subscription-empty">No hay negocios para este filtro.</p> : (
              <table className="subscription-table">
                <thead><tr><th scope="col">Negocio</th><th scope="col">Mensualidad (COP)</th><th scope="col">Vencimiento</th>
                  <th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.businessId} className="subscription-row">
                      <th scope="row"><strong>{item.businessName}</strong>{item.businessId !== item.businessName && <small>{item.businessId}</small>}</th>
                      <td data-label="Mensualidad"><strong>{item.monthlyFeeCop === null ? 'Sin tarifa' : formatMoney(item.monthlyFeeCop)}</strong></td>
                      <td data-label="Vencimiento">{formatDate(item.expiresOn)}</td>
                      <td data-label="Estado"><span className={'subscription-status subscription-' + item.status}>{statusLabels[item.status]}</span></td>
                      <td data-label="Acciones">
                        <details>
                          <summary>{item.revision === 0 ? 'Configurar' : 'Editar'}</summary>
                          <PlatformForm key={item.revision} action={saveSubscription.bind(null, item.businessId, item.revision)} submit="Guardar suscripción" primary>
                            <label>Mensualidad en pesos colombianos
                              <input name="monthlyFeeCop" type="number" min={0} max={1000000000} step={1} defaultValue={item.monthlyFeeCop ?? ''} required />
                            </label>
                            <label>Fecha de vencimiento
                              <input name="expiresOn" type="date" min="2000-01-01" max="9999-12-31" defaultValue={item.expiresOn ?? ''} required />
                            </label>
                          </PlatformForm>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <nav className="platform-pagination subscription-pager" aria-label="Paginación de suscripciones">
              {after && <Link href={href('')}>Primera página</Link>}
              {data.nextCursor && <Link href={href(data.nextCursor)}>Siguiente página</Link>}
            </nav>
          </section>
        </>
      )}
    </main>
  );
}
