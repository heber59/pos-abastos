import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop, saleDateTime } from '../../caja/values';

export default async function SalesHistory({ searchParams }) {
  const { token } = await cashierSession(true);
  const { after } = await searchParams;
  const query = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  const { data, error } = await cashierData('/caja/ventas' + query, { token });
  return (
    <main className="page-content till">
      <Link href="/negocio">Volver a Mi negocio</Link>
      <h1>Historial de ventas</h1>
      <section className="demo-card" aria-label="Ventas registradas">
        {error && <p role="alert">{error}</p>}
        {data?.sales.length === 0 && <p>{query ? 'No hay más ventas.' : 'Aún no hay ventas registradas.'}</p>}
        {data?.sales.length > 0 && (
          <ul className="sale-list">
            {data.sales.map(({ saleId, registeredAt, total }) => (
              <li key={saleId}>
                <time dateTime={registeredAt}>{saleDateTime(registeredAt)}</time>
                <strong>{cop(total)}</strong>
                <Link href={'/caja/ventas/' + encodeURIComponent(saleId)} aria-label={`Ver venta ${saleId}`}>
                  Ver venta <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {(query || data?.next) && (
          <nav className="business-actions" aria-label="Páginas de ventas">
            {query && <Link href="/negocio/ventas">Primera página</Link>}
            {data?.next && <Link href={'/negocio/ventas?' + new URLSearchParams({ after: data.next })}>Siguiente página</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
