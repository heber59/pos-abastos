import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop, saleDateTime } from '../../caja/values';
import './activity.css';

function Activity({ item, label }) {
  const receipt = item.ventaId && '/caja/ventas/' + encodeURIComponent(item.ventaId);
  return (
    <li>
      <div className="activity-info">
        <strong>{label}</strong>
        <time dateTime={item.at}>{saleDateTime(item.at)}</time>
        <span>{item.usuario ? 'Por ' + item.usuario : 'Usuario no registrado'}</span>
      </div>
      <div className="activity-info">
        <span>{item.detalle || item.entidad}</span>
        {item.identificacion ? <span>Identificación · {item.identificacion}</span> : item.tipo === 'venta' && <span>Venta rápida</span>}
        {item.total != null && <strong>{cop(item.total)}</strong>}
        {item.productoId && (
          <Link href={'/negocio/historial?' + new URLSearchParams({ producto: item.productoId })}>
            Historial del producto
          </Link>
        )}
        {item.loanId && <Link href={'/negocio/prestamos/' + encodeURIComponent(item.loanId)}>Ver pagos</Link>}
        {receipt && <Link href={receipt}>Ver venta</Link>}
        {receipt && item.photoAvailable && (
          <a href={receipt + '/foto'} target="_blank" rel="noopener">Ver foto del comprobante ↗</a>
        )}
      </div>
      {item.entidad && <small>Referencia · {item.entidad}</small>}
    </li>
  );
}

export default async function ActivityLog({ searchParams }) {
  const { token } = await cashierSession(true);
  const params = await searchParams;
  const filters = new URLSearchParams();
  for (const name of ['tipo', 'dia', 'identificacion', 'producto']) {
    const value = params[name];
    if (typeof value === 'string' && value.trim()) filters.set(name, value.trim());
  }
  const query = new URLSearchParams(filters);
  if (typeof params.cursor === 'string' && params.cursor) query.set('cursor', params.cursor);
  const { data, error } = await cashierData('/auditoria?' + query, { token });
  const types = data?.tipos ?? [];
  const labels = new Map(types.map(({ id, label }) => [id, label]));
  const next = new URLSearchParams(filters);
  if (data?.nextCursor) next.set('cursor', data.nextCursor);

  return (
    <main className="page-content till activity-log">
      <h1>Historial</h1>
      {params.devolver === '1' && <p>Abre la venta para registrar una devolución bajo el recibo.
        Para una venta a crédito pendiente, abre el recibo desde <Link href="/negocio/prestamos">Préstamos</Link>.</p>}
      <form key={filters.toString()} className="demo-card" method="get" action="/negocio/historial">
        <div className="catalog-fields">
          <label>Actividad
            <select name="tipo" defaultValue={filters.get('tipo') ?? ''}>
              <option value="">Todas</option>
              {types.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label>Día en Colombia<input type="date" name="dia" defaultValue={filters.get('dia')} /></label>
          <label>Identificación del cliente<input name="identificacion" maxLength={128} defaultValue={filters.get('identificacion')} /></label>
          <label>Código del producto<input name="producto" maxLength={128} defaultValue={filters.get('producto')} /></label>
        </div>
        <div className="business-actions">
          <button className="mode-button" type="submit">Filtrar</button>
          <a href="/negocio/historial">Limpiar filtros</a>
        </div>
      </form>
      <section className="demo-card" aria-label="Registro de actividad">
        {error && <p role="alert">{error}</p>}
        {data?.items.length === 0 && <p>No hay movimientos para esta consulta.</p>}
        {data?.items.length > 0 && (
          <ul className="sale-list">
            {data.items.map(item => <Activity key={item.id} item={item} label={labels.get(item.tipo) ?? item.tipo} />)}
          </ul>
        )}
        {(query.has('cursor') || data?.nextCursor) && (
          <nav className="business-actions" aria-label="Páginas de actividad">
            {query.has('cursor') && <Link href={'/negocio/historial?' + filters}>Primera página</Link>}
            {data?.nextCursor && <Link href={'/negocio/historial?' + next}>Siguiente página</Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
