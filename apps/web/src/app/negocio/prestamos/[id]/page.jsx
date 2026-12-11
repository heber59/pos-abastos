import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cashierData, cashierSession } from '../../../../features/cashier/server';
import { cop } from '../../../caja/values';
import { calendarLabel, directionLabel, statusLabel } from '../labels';
import { LoanForm } from '../loan-form';

export default async function LoanDetail({ params }) {
  const { token } = await cashierSession(true);
  const { id } = await params;
  const { data: loan, error, status } = await cashierData('/prestamos/' + encodeURIComponent(id), { token });
  if (status === 404) notFound();
  return (
    <main className="page-content till">
      <div className="till-title">
        <h1>Detalle del préstamo</h1>
        <Link href="/negocio/prestamos">Préstamos <span aria-hidden="true">→</span></Link>
      </div>
      {error ? <p role="alert">{error}</p> : (
        <div className="till-preparation">
          <section className="demo-card">
            <h2>{directionLabel[loan.direction]}</h2>
            <p>{statusLabel[loan.status]}</p>
            {loan.counterparty && <p>{loan.counterparty}</p>}
            <p>Fecha del préstamo {calendarLabel(loan.date)}</p>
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
          {loan.status !== 'paid' && (
            <section className="demo-card">
              <h2>Registrar abono {loan.direction === 'lent' ? 'recibido' : 'entregado'}</h2>
              <LoanForm loanId={id} loanDate={loan.date} />
            </section>
          )}
        </div>
      )}
    </main>
  );
}
