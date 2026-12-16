import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cashierData, cashierSession } from '../../features/cashier/server';
import { AccessForm } from '../acceso/forms';
import { cop, stockLabel } from '../caja/values';
import '../acceso/access.css';

export const dynamic = 'force-dynamic';

function stockPageHref(after) {
  return '/negocio?' + new URLSearchParams({ after }) + '#stock';
}

export default async function BusinessHome({ searchParams }) {
  const { token, administrator } = await cashierSession();
  if (!administrator) redirect('/caja');

  const query = await searchParams;
  const after = typeof query.after === 'string' ? query.after : '';
  const [sales, stock] = await Promise.all([
    cashierData('/caja/resumen-ventas', { token }),
    cashierData('/caja/productos' + (after ? '?' + new URLSearchParams({ after }) : ''), { token }),
  ]);
  const products = stock.data ?? [];

  return (
    <main className="page-content">
      <h1>Mi negocio</h1>
      <div className="demo-grid">
        <section className="demo-card" aria-labelledby="ventas-hoy">
          <h2 id="ventas-hoy">Ventas de hoy</h2>
          {sales.error ? <p role="status">No pudimos consultar las ventas.</p> : (
            <>
              <p className="demo-value">{cop(sales.data.total)}</p>
              <p>Ventas registradas: {sales.data.count}</p>
            </>
          )}
          <Link className="mode-button action-link" href="/negocio/historial?tipo=venta">
            Ver ventas
          </Link>
        </section>
        <section id="stock" className="demo-card" aria-labelledby="stock-title">
          <h2 id="stock-title">Stock por producto</h2>
          {stock.error ? <p role="status">No pudimos consultar el stock.</p>
            : products.length ? (
              <dl className="business-stock">
                {products.map((product) => (
                  <div key={product.id}>
                    <dt>{product.name}</dt>
                    <dd>{stockLabel(product)}</dd>
                  </div>
                ))}
              </dl>
            ) : <p>{after ? 'Llegaste al fin del listado.' : 'Aún no hay productos.'}</p>}
          <nav className="business-actions" aria-label="Páginas de inventario">
            {after && <Link href="/negocio#stock">Primera página</Link>}
            {products.length === 100 && <Link href={stockPageHref(products.at(-1).id)}>Siguiente página</Link>}
          </nav>
        </section>
      </div>
      {sales.error ? <p role="status">No pudimos consultar los saldos, vencimientos y desperdicio.</p> : (
        <section className="demo-grid" aria-label="Saldos y desperdicio">
          <div className="demo-card">
            <h2>Cuánto debo</h2>
            <p className="demo-value">{cop(sales.data.payable)}</p>
            {sales.data.paymentsDue > 0 && <p className="due-flag"><strong>Pagos que vencen hoy: {sales.data.paymentsDue}</strong></p>}
            <Link href="/negocio/cartera">Ver cartera</Link>
          </div>
          <div className="demo-card">
            <h2>Cuánto me deben</h2>
            <p className="demo-value">{cop(sales.data.receivable)}</p>
            {sales.data.collectionsDue > 0 && <p className="due-flag"><strong>Cobros que vencen hoy: {sales.data.collectionsDue}</strong></p>}
            <Link href="/negocio/prestamos">Ver préstamos</Link>
          </div>
          <div className="demo-card">
            <h2>Desperdicio de hoy</h2>
            <p className="demo-value">{cop(sales.data.waste)}</p>
            <small>Pérdidas informadas en las devoluciones de hoy.</small>
          </div>
        </section>
      )}
      <details className="demo-card business-staff">
        <summary>Crear vendedor</summary>
        <AccessForm />
      </details>
    </main>
  );
}
