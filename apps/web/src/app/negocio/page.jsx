import Link from 'next/link';
import { SalesReport } from './sales-report';
import { cashierBrand, cashierData, cashierSession } from '../../features/cashier/server';
import { cop, stockLabel } from '../caja/values';

export const dynamic = 'force-dynamic';

function stockPageHref(after, periodo) {
  return '/negocio?' + new URLSearchParams({ after, periodo }) + '#stock';
}

export default async function BusinessHome({ searchParams }) {
  const { token, permissions } = await cashierSession(false, 'summary');

  const query = await searchParams;
  const after = typeof query.after === 'string' ? query.after : '';
  const period = ['semana', 'mes'].includes(query.periodo) ? query.periodo : 'dia';
  const title = { dia: 'hoy', semana: 'esta semana', mes: 'este mes' }[period];
  const sales = await cashierData('/caja/resumen-ventas?periodo=' + period, { token });
  if (!sales.error && ['cierre', 'ganancias'].includes(query.informe)) {
    return <SalesReport report={sales.data} brand={await cashierBrand(token)}
      period={period} gains={query.informe === 'ganancias'} />;
  }
  const stock = await cashierData('/caja/productos' + (after ? '?' + new URLSearchParams({ after }) : ''), { token });
  const products = stock.data ?? [];

  return (
    <main className="page-content">
      <h1>Mi negocio</h1>
      <nav className="business-actions" aria-label="Período del resumen">
        {Object.entries({ dia: 'Día', semana: 'Semana', mes: 'Mes' }).map(([key, label]) =>
          <Link href={'/negocio?periodo=' + key} key={key}
            aria-current={period === key ? 'page' : undefined}
            className={'mode-button action-link' + (period === key ? '' : ' action-link-secondary')}>{label}</Link>)}
      </nav>
      <div className="demo-grid">
        <section className="demo-card" aria-labelledby="ventas-hoy">
          <h2 id="ventas-hoy">Ventas de {title}</h2>
          {sales.error ? <p role="status">No pudimos consultar las ventas.</p> : (
            <>
              <p className="demo-value">{cop(sales.data.total)}</p>
              <p>Ventas registradas: {sales.data.count}</p>
              <small>{sales.data.start} — {sales.data.finish} · Colombia</small>
              <div className="business-actions summary-actions">
                <Link prefetch={false} className="mode-button action-link" href={'/negocio?periodo=' + period + '&informe=cierre'}>
                  Cerrar {{ dia: 'día', semana: 'semana', mes: 'mes' }[period]}
                </Link>
                <Link prefetch={false} className="mode-button action-link action-link-secondary"
                  href={'/negocio?periodo=' + period + '&informe=ganancias'}>Ganancias</Link>
              </div>
            </>
          )}
          {permissions.includes('history') && <Link className="mode-button action-link" href="/negocio/historial?tipo=venta">
            Ver ventas
          </Link>}
        </section>
        <section id="stock" className="demo-card" aria-labelledby="stock-title">
          <h2 id="stock-title">Stock actual por producto</h2>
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
            {after && <Link href={'/negocio?periodo=' + period + '#stock'}>Primera página</Link>}
            {products.length === 100 && <Link href={stockPageHref(products.at(-1).id, period)}>Siguiente página</Link>}
          </nav>
        </section>
      </div>
      {sales.error ? <p role="status">No pudimos consultar los saldos, vencimientos y desperdicio.</p> : (
        <section className="demo-grid" aria-label="Saldos y desperdicio">
          <div className="demo-card">
            <h2>Cuánto debo</h2>
            <p className="demo-value">{cop(sales.data.payable)}</p>
            {sales.data.paymentsDue > 0 && <p className="due-flag"><strong>Pagos que vencen {title}: {sales.data.paymentsDue}</strong></p>}
            {permissions.includes('payables') && <Link href="/negocio/cartera">Ver cartera</Link>}
          </div>
          <div className="demo-card">
            <h2>Cuánto me deben</h2>
            <p className="demo-value">{cop(sales.data.receivable)}</p>
            {sales.data.collectionsDue > 0 && <p className="due-flag"><strong>Cobros que vencen {title}: {sales.data.collectionsDue}</strong></p>}
            {permissions.includes('loans') && <Link href="/negocio/prestamos">Ver préstamos</Link>}
          </div>
          <div className="demo-card">
            <h2>Desperdicio de {title}</h2>
            <p className="demo-value">{cop(sales.data.waste)}</p>
            <small>Pérdidas informadas en las devoluciones de {title}.</small>
            <h3>Compras y mermas</h3>
            {sales.data.purchases?.map((item, index) => (
              <p key={index}><strong>{item.name}</strong> · Compra de {stockLabel(item)}<br />
                Perdido {stockLabel({ ...item, quantity: item.lost })}<br />
                Banco de alimentos {stockLabel({ ...item, quantity: item.donated })}
              </p>
            )) ?? <p>Sin compras en el período.</p>}
          </div>
        </section>
      )}
    </main>
  );
}
