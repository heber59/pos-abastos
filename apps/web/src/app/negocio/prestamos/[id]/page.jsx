import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cashierData, cashierSession } from '../../../../features/cashier/server';
import { cop } from '../../../caja/values';
import { calendarLabel, directionLabel, statusLabel } from '../labels';
import { LoanForm } from '../loan-form';
import { OrderForm } from '../order-form';

export default async function LoanDetail({ params }) {
  const { token } = await cashierSession(false, ['payables', 'loans']);
  const { id } = await params;
  const { data: loan, error, status } = await cashierData('/prestamos/' + encodeURIComponent(id), { token });
  if (status === 404) notFound();
  const supplier = loan?.direction === 'received';
  const awaiting = loan?.purchaseId && !loan.received;
  return (
    <main className="page-content till">
      <div className="till-title">
        <h1>{supplier ? 'Detalle de cartera' : 'Detalle del préstamo'}</h1>
        <Link className="breadcrumb" href={supplier ? '/negocio/cartera' : '/negocio/prestamos'}>{supplier ? 'Cartera' : 'Préstamos'} <span aria-hidden="true">→</span></Link>
      </div>
      {error ? <p role="alert">{error}</p> : (
        <div className="till-preparation">
          <section className="demo-card">
            <h2>{directionLabel[loan.direction]}</h2>
            <p>{loan.purchaseCancelled ? loan.closureReason : loan.closureReason
              ? 'Cerrado · ' + loan.closureReason.replace(/\$([0-9.]+)/, (_, amount) => cop(amount)) : statusLabel[loan.status]}</p>
            {loan.purchaseId && <p>{loan.productName} · Pedido de {loan.orderedQuantity} {loan.unit === 'kg' ? 'kg' : 'unidades'} · {
              loan.purchaseCancelled ? 'Cancelado' : loan.received ? 'Recibido' : loan.closureReason ? 'Cancelado' : 'Por recibir'}</p>}
            {loan.received && !loan.purchaseCancelled && loan.receivedQuantity && <p>Ingresaron {loan.receivedQuantity} {loan.unit === 'kg' ? 'kg' : 'unidades'}</p>}
            {loan.purchaseId && loan.received && <Link href={'/negocio/compras/' + encodeURIComponent(loan.purchaseId)}>Ver compra</Link>}
            {loan.partialReason && <p>Entrega parcial · {loan.partialReason}</p>}
            {loan.counterparty && <p>{loan.counterparty}</p>}
            <p>Fecha {calendarLabel(loan.date)}</p>
            {loan.dueDate && <p>Vencimiento {calendarLabel(loan.dueDate)}</p>}
            {loan.reference && <p>Referencia {loan.reference}</p>}
            <p>Monto inicial {cop(loan.amount)}</p>
            <strong>Saldo {cop(loan.balance)}</strong>
            <h2>Historial de abonos</h2>
            {loan.repayments.length ? (
              <ul className="sale-list">
                {loan.repayments.map(({ repaymentId, amount, date }) => (
                  <li key={repaymentId}><time dateTime={date}>{calendarLabel(date)}</time><strong>{cop(amount)}</strong></li>
                ))}
              </ul>
            ) : <p>Aún no hay abonos.</p>}
          </section>
          {loan.status !== 'paid' && !loan.closureReason && (
            <section className="demo-card">
              {awaiting ? <>
                <h2>Recibir mercancía</h2>
                <OrderForm id={id} kind="receive" ordered={loan.orderedQuantity} unit={loan.unit} />
              </> : <>
                <h2>Registrar abono {supplier ? 'entregado' : 'recibido'}</h2>
                <LoanForm loanId={id} loanDate={loan.date} />
              </>}
              {loan.purchaseId && <details>
                <summary>{awaiting ? 'Cancelar pedido no recibido' : 'Cerrar saldo por pérdida'}</summary>
                <OrderForm id={id} kind={awaiting ? 'missing' : 'loss'} />
              </details>}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
