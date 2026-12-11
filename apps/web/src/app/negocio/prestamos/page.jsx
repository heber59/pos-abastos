import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop } from '../../caja/values';
import { calendarLabel, directionLabel, statusLabel } from './labels';
import { LoanForm } from './loan-form';

export default async function LoansPage({ searchParams }) {
  const { token } = await cashierSession(true);
  const { after } = await searchParams;
  const cursor = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  const { data, error } = await cashierData('/prestamos' + cursor, { token });
  return (
    <main className="page-content till">
      <h1>Préstamos</h1>
      <div className="till-preparation">
        <section className="demo-card">
          <h2>Registrar préstamo</h2>
          <LoanForm />
        </section>
        <section className="demo-card">
          <h2>Préstamos registrados</h2>
          {error && <p role="alert">{error}</p>}
          {data?.loans.length === 0 && <p>{cursor ? 'No hay más préstamos.' : 'Aún no hay préstamos registrados.'}</p>}
          {data?.loans.length > 0 && (
            <ul className="sale-list">
              {data.loans.map(({ loanId, direction, counterparty, date, balance, status }) => (
                <li key={loanId}>
                  <div>
                    <strong>{directionLabel[direction]}</strong> · <time dateTime={date}>{calendarLabel(date)}</time><br />
                    {counterparty && <>{counterparty}<br /></>}
                    {statusLabel[status]} · Saldo {cop(balance)}
                  </div>
                  <Link href={'/negocio/prestamos/' + encodeURIComponent(loanId)}
                    aria-label={`Ver préstamo ${directionLabel[direction].toLowerCase()}${counterparty ? ' de ' + counterparty : ''}, ${calendarLabel(date)}`}>
                    Ver préstamo <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {(cursor || data?.next) && (
            <nav aria-label="Páginas de préstamos">
              {cursor && <Link href="/negocio/prestamos">Primera página</Link>}
              {data?.next && <Link href={'/negocio/prestamos?' + new URLSearchParams({ after: data.next })}>Siguiente página</Link>}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
