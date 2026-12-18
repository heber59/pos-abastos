import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop } from '../../caja/values';
import { calendarLabel, directionLabel, statusLabel } from './labels';
import { CreditSales } from './credit-sales';

export default async function LoanList({ searchParams, suppliers = false }) {
  const { token } = await cashierSession(false, suppliers ? 'payables' : 'loans');
  const { after } = await searchParams;
  const base = suppliers ? '/negocio/cartera' : '/negocio/prestamos';
  const cursor = typeof after === 'string' && after;
  const query = new URLSearchParams({ direction: suppliers ? 'received' : 'lent' });
  if (cursor) query.set('after', cursor);
  const { data, error } = await cashierData('/prestamos?' + query, { token });
  return (
    <main className="page-content till loan-list">
      <div className="till-title">
        <h1>{suppliers ? 'Cartera de proveedores' : 'Préstamos a clientes'}</h1>
        <Link href={suppliers ? '/negocio/inventario' : '/caja'}>
          {suppliers ? 'Registrar compra' : 'Registrar venta'} <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className={suppliers ? 'till-fields' : 'till-preparation'}>
        {!suppliers && <CreditSales token={token} />}
        <section className="demo-card">
          <h2>{suppliers ? 'Compras a crédito' : 'Historial de préstamos'}</h2>
          {!suppliers && <Link href="/negocio/historial?tipo=venta">Consultar ventas y abonos en los recibos</Link>}
          {error && <p role="alert">{error}</p>}
          {data?.loans.length === 0 && <p>{cursor ? 'No hay más registros.' : 'Aún no hay registros.'}</p>}
          {data?.loans.length > 0 && (
            <ul className="sale-list">
              {data.loans.map(({ loanId, direction, counterparty, date, balance, status, purchaseId, received, closureReason, productName, dueDate, purchaseCancelled }) => (
                <li key={loanId}>
                  <div>
                    <strong>{directionLabel[direction]}</strong> · <time dateTime={date}>{calendarLabel(date)}</time><br />
                    {counterparty && <>{counterparty}<br /></>}
                    {productName && <>{productName}<br /></>}
                    {purchaseCancelled ? 'Compra cancelada' : closureReason ? 'Cerrado' : statusLabel[status]} · Saldo {cop(balance)}
                    {dueDate && status !== 'paid' && !closureReason && <> · Vence {calendarLabel(dueDate)}</>}
                    {purchaseId && received === false && !closureReason && <p>Por recibir</p>}
                  </div>
                  <Link href={'/negocio/prestamos/' + encodeURIComponent(loanId)}
                    aria-label={`Ver préstamo ${directionLabel[direction].toLowerCase()}${counterparty ? ' de ' + counterparty : ''}, ${calendarLabel(date)}`}>
                    Ver detalle <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {(cursor || data?.next) && (
            <nav aria-label="Páginas de préstamos">
              {cursor && <Link href={base}>Primera página</Link>}
              {data?.next && <Link href={base + '?' + new URLSearchParams({ after: data.next })}>Siguiente página</Link>}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
