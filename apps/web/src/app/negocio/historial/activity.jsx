import { Filters } from './filters';
import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop, saleDateTime } from '../../caja/values';
import './activity.css';

function Activity({ item, label, returns }) {
  const receipt = item.ventaId && '/caja/ventas/' + encodeURIComponent(item.ventaId);
  return (
    <li>
      <div className="activity-info">
        <strong>{item.cancelada ? (item.compraId ? 'Compra cancelada' : 'Venta cancelada') : label}</strong>
        <time dateTime={item.at}>{saleDateTime(item.at)}</time>
        <span>{item.usuario ? 'Por ' + item.usuario : 'Usuario no registrado'}</span>
      </div>
      <div className="activity-info">
        <span>{item.detalle || item.entidad}</span>
        {item.identificacion ? <span>Identificación · {item.identificacion}</span> : item.tipo === 'venta' && <span>Venta rápida</span>}
        {item.total != null && <strong>{cop(item.total)}</strong>}
        {!returns && item.productoId && (
          <Link href={'/negocio/historial?' + new URLSearchParams({ producto: item.productoId })}>
            Historial del producto
          </Link>
        )}
        {item.loanId && <Link href={'/negocio/prestamos/' + encodeURIComponent(item.loanId)}>Ver pagos</Link>}
        {item.compraId && <Link href={'/negocio/compras/' + encodeURIComponent(item.compraId)}>Ver compra</Link>}
        {receipt && <Link href={returns && !item.cancelada ? receipt + '?devolver=1#devoluciones' : receipt}>{returns && !item.cancelada ? 'Registrar devolución' : 'Ver venta'}</Link>}
        {receipt && item.photoAvailable && (
          <a href={receipt + '/foto'} target="_blank" rel="noopener">Ver foto del comprobante ↗</a>
        )}
      </div>
      {item.entidad && <small>Referencia · {item.entidad}</small>}
    </li>
  );
}

export default async function ActivityLog({ searchParams, returns = false }) {
  const path = returns ? '/negocio/devoluciones' : '/negocio/historial';
  const { token } = await cashierSession(false, returns ? 'returns' : 'history');
  const params = await searchParams;
  const filters = new URLSearchParams();
  for (const name of ['tipo', 'dia', 'identificacion', 'producto']) {
    const value = params[name];
    if (typeof value === 'string' && value.trim()) filters.set(name, value.trim());
  }
  if (returns) filters.set('tipo', 'venta');
  const query = new URLSearchParams(filters);
  if (typeof params.cursor === 'string' && params.cursor) query.set('cursor', params.cursor);
  const { data, error } = await cashierData('/auditoria?' + query, { token });
  const types = data?.tipos ?? [];
  const labels = new Map(types.map(({ id, label }) => [id, label]));
  const next = new URLSearchParams(filters);
  if (data?.nextCursor) next.set('cursor', data.nextCursor);

  return (
    <main className="page-content till activity-log">
      <h1>{returns ? 'Devoluciones' : 'Historial'}</h1>
      {returns && <p>Elige la venta que quieres ajustar. Para créditos pendientes, abre el recibo desde <Link href="/negocio/prestamos">Préstamos</Link>.</p>}
      <Filters types={types} values={filters.toString()} returns={returns} path={path} />
      <section className="demo-card" aria-label="Registro de actividad">
        {error && <p role="alert">{error}</p>}
        {data?.items.length === 0 && <p>No hay movimientos para esta consulta.</p>}
        {data?.items.length > 0 && (
          <ul className="sale-list">
            {data.items.map(item => <Activity returns={returns} key={item.id} item={item} label={labels.get(item.tipo) ?? item.tipo} />)}
          </ul>
        )}
        {(query.has('cursor') || data?.nextCursor) && (
          <nav className="business-actions" aria-label="Páginas de actividad">
            {query.has('cursor') && <Link href={path + '?' + filters}>Primera página</Link>}
            {data?.nextCursor && <Link href={path + '?' + next}>Siguiente página</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
