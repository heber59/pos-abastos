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
  const after = typeof query.after === 'string' ? query.after : '';
  const params = new URLSearchParams({ limit: '20' });
  if (after) params.set('after', after);
  const response = kind === 'active' ? await platformRequest('suscripciones?' + params, { token: cookie.token }) : null;
  if (response?.status === 401) redirect('/acceso');
  const data = response?.ok ? await response.json().catch(() => null) : null;
  return (
    <main className="page-content platform">
      <header className="platform-header">
        <div><h1>Clientes y suscripciones</h1><p>Control comercial de AlPos por negocio.</p></div>
        <Link className="platform-button" href="/plataforma">Volver a Plataforma</Link>
      </header>
      {!data ? <p role="alert">No se pudieron consultar las suscripciones. Recarga para reintentar.</p> : (
        <>
          <section className="subscription-summary" aria-label="Resumen de suscripciones">
            {[
              ['Negocios', data.summary.total], ['Vigentes (incluye por vencer)', data.summary.active],
              ['Por vencer en 7 días', data.summary.due], ['Vencidas', data.summary.expired],
              ['Sin configurar', data.summary.unconfigured], ['Mensualidad vigente estimada', formatMoney(data.summary.monthlyFeeCop)],
            ].map(([label, value]) => <article className="demo-card" key={label}><h2>{label}</h2><strong>{value}</strong></article>)}
          </section>
          <p>La mensualidad es un valor pactado, no un pago recibido. Vencer no suspende el acceso.</p>
          <section className="demo-card" aria-labelledby="subscription-list">
            <h2 id="subscription-list">Suscripciones por negocio</h2>
            {data.items.length === 0 ? <p>No hay negocios en esta página.</p> : (
              <ul className="platform-rows">
                {data.items.map((item) => (
                  <li key={item.businessId} className="subscription-row">
                    <div>
                      <h3>{item.businessName}</h3><p>{item.businessId}</p>
                      <span className={'subscription-status subscription-' + item.status}>{statusLabels[item.status]}</span>
                    </div>
                    <dl className="platform-data">
                      <div><dt>Mensualidad</dt><dd>{item.monthlyFeeCop === null ? 'Sin tarifa' : formatMoney(item.monthlyFeeCop)}</dd></div>
                      <div><dt>Vence el</dt><dd>{formatDate(item.expiresOn)}</dd></div>
                    </dl>
                    <details>
                      <summary>{item.revision === 0 ? 'Configurar suscripción' : 'Editar suscripción'}</summary>
                      <PlatformForm key={item.revision} action={saveSubscription.bind(null, item.businessId, item.revision)} submit="Guardar suscripción" primary>
                        <label>Mensualidad en pesos colombianos
                          <input name="monthlyFeeCop" type="number" min={0} max={1000000000} step={1} defaultValue={item.monthlyFeeCop ?? ''} required />
                        </label>
                        <label>Fecha de vencimiento
                          <input name="expiresOn" type="date" min="2000-01-01" max="9999-12-31" defaultValue={item.expiresOn ?? ''} required />
                        </label>
                      </PlatformForm>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            <nav className="platform-pagination" aria-label="Paginación de suscripciones">
              {after && <Link href="/plataforma/suscripciones">Primera página</Link>}
              {data.nextCursor && <Link href={'/plataforma/suscripciones?' + new URLSearchParams({ after: data.nextCursor })}>Siguiente página</Link>}
            </nav>
          </section>
        </>
      )}
    </main>
  );
}
