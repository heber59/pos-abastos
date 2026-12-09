import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop, saleDateTime } from '../../caja/values';

export default async function SalesLogs({ searchParams }) {
  const { token } = await cashierSession(true);
  const { after } = await searchParams;
  const query = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  const { data, error } = await cashierData('/caja/ventas' + query, { token });
  return (
    <main className="page-content till">
      <Link href="/negocio">Volver a Mi negocio</Link>
      <h1>Logs</h1>
      <section className="demo-card" aria-label="Ventas registradas">
        <h2>Ventas registradas</h2>
        {error && <p role="alert">{error}</p>}
        {data?.sales.length === 0 && <p>{query ? 'No hay más ventas.' : 'Aún no hay ventas registradas.'}</p>}
        {data?.sales.length > 0 && (
          <ul className="sale-list">
            {data.sales.map(({ saleId, registeredAt, total, photoAvailable }) => {
              const receipt = '/caja/ventas/' + encodeURIComponent(saleId);
              return (
                <li key={saleId}>
                  <time dateTime={registeredAt}>{saleDateTime(registeredAt)}</time>
                  <strong>{cop(total)}</strong>
                  {photoAvailable ? (
                    <a href={receipt + '/foto'} target="_blank" rel="noopener"
                      aria-label={`Ver foto del comprobante de la venta ${saleId} (abre otra pestaña)`}>
                      Ver foto del comprobante <span aria-hidden="true">↗</span>
                    </a>
                  ) : <span>Sin foto disponible</span>}
                  <Link href={receipt} aria-label={`Ver venta ${saleId}`}>
                    Ver venta <span aria-hidden="true">→</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {(query || data?.next) && (
          <nav className="business-actions" aria-label="Páginas de ventas">
            {query && <Link href="/negocio/logs">Primera página</Link>}
            {data?.next && <Link href={'/negocio/logs?' + new URLSearchParams({ after: data.next })}>Siguiente página</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
