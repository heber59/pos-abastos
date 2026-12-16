import { SaleReturns } from './sale-returns';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cashierData, cashierSession } from '../../../../features/cashier/server';
import { EmailReceipt } from './email-receipt';
import { CreditHistory } from '../../../negocio/prestamos/credit-sales';
import { ShareReceipt } from './share-receipt';
import { PrintReceipt } from './print-receipt';
import './receipt.css';

export default async function ReceiptPage({ params, searchParams }) {
  const { token, administrator } = await cashierSession(false, 'sales');
  const { id } = await params;
  const { data, error, status } = await cashierData('/caja/ventas/' + encodeURIComponent(id), { token });
  if (status === 404) notFound();
  return (
    <main className="page-content till receipt-page">
      <nav aria-label="Volver desde el recibo">
        <Link href="/caja">Volver a caja</Link>
        {administrator && <Link href="/negocio/historial?tipo=venta">Historial de ventas</Link>}
      </nav>
      {error ? <p role="alert">{error}</p> : (
        <div className="receipt-layout">
          <article className="receipt-paper" aria-label="Comprobante de venta">
            {data.ticket.map(({ kind, text, amount }, index) => {
              const Tag = kind === 'heading' ? 'h1' : kind === 'section' ? 'h2' : 'div';
              return (
                <Tag key={index} className={'ticket-' + kind}>
                  <span>{text}</span>
                  {amount && <strong>{amount}</strong>}
                </Tag>
              );
            })}
          </article>
          <section className="demo-card receipt-actions" aria-labelledby="receipt-actions-title">
            <h2 id="receipt-actions-title">Entregar recibo</h2>
            <PrintReceipt rows={data.ticket} />
            <ShareReceipt key={id} rows={data.ticket} id={id} />
            {data.sale.customerId && <EmailReceipt id={id} email={data.email} available={data.emailAvailable} />}
            {data.photoAvailable && (
              <a href={'/caja/ventas/' + encodeURIComponent(id) + '/foto'} target="_blank" rel="noopener">
                Ver foto del comprobante <span aria-hidden="true">↗</span>
              </a>
            )}
          </section>
          <SaleReturns expanded={(await searchParams).devolver === '1'} token={token} saleId={id} sale={data.sale} administrator={administrator} />
          {data.sale.settlement.status === 'credit' && <CreditHistory token={token} saleId={id} />}
        </div>
      )}
    </main>
  );
}
