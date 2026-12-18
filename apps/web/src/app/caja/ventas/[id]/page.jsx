import { SaleReturns } from './sale-returns';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cashierBrand, cashierData, cashierSession } from '../../../../features/cashier/server';
import { EmailReceipt } from './email-receipt';
import { ReceiptDelivery } from './receipt-delivery';
import { CancelSale } from './cancel-sale';
import { saleDateTime } from '../../values';
import './receipt.css';

export default async function ReceiptPage({ params, searchParams }) {
  const { token, permissions } = await cashierSession(false, ['sales', 'returns', 'loans', 'history']);
  const { id } = await params;
  const [{ data, error, status }, brand] = await Promise.all([
    cashierData('/caja/ventas/' + encodeURIComponent(id), { token }),
    cashierBrand(token),
  ]);
  const logo = /^data:image\/(jpeg|png|webp);base64,/.test(brand?.logoReference) ? brand.logoReference : null;
  if (status === 404) notFound();
  return (
    <main className="page-content till receipt-page">
      <nav aria-label="Volver desde el recibo">
        <Link href="/caja">Volver a caja</Link>
        {permissions.includes('history') && <Link href="/negocio/historial?tipo=venta">Historial de ventas</Link>}
      </nav>
      {error ? <p role="alert">{error}</p> : (
        <div className="receipt-layout">
          {data.cancellation && (
            <section className="demo-card receipt-actions cancellation-notice" role="status">
              <h2>Venta cancelada</h2>
              <p>Cancelada por <strong>{data.cancellation.actor}</strong> · {saleDateTime(data.cancellation.at)}</p>
              <p><strong>Motivo</strong> · {data.cancellation.reason}</p>
            </section>
          )}
          <article className="receipt-paper" aria-label="Comprobante de venta">
            {data.ticket.map(({ kind, text, amount }, index) => {
              const Tag = kind === 'heading' ? 'h1' : kind === 'section' ? 'h2' : 'div';
              return (
                <Tag key={index} className={'ticket-' + kind}>
                  {kind === 'merchant' && logo && <img className="ticket-logo" src={logo} alt="" />}
                  <span>{text}</span>
                  {amount && <strong>{amount}</strong>}
                </Tag>
              );
            })}
          </article>
          {!data.cancellation && <section className="demo-card receipt-actions" aria-labelledby="receipt-actions-title">
            <h2 id="receipt-actions-title">Entregar recibo</h2>
            <ReceiptDelivery src={logo} key={id} rows={data.ticket} id={data.reference} />
            {permissions.some(id => ['loans','sales'].includes(id)) && data.sale.customerId && <EmailReceipt id={id} email={data.email} available={data.emailAvailable} />}
            {permissions.includes('sales') && data.photoAvailable && (
              <a href={'/caja/ventas/' + encodeURIComponent(id) + '/foto'} target="_blank" rel="noopener">
                Ver foto del comprobante <span aria-hidden="true">↗</span>
              </a>
            )}
            {permissions.includes('sales') && data.canCancel ? <CancelSale key={'cancel-' + id} saleId={id} sale={data.sale} /> : data.cancellationBlock && (
              <p className="cancellation-block"><strong>No se puede cancelar la venta.</strong> {data.cancellationBlock}</p>
            )}
          </section>}
          {!data.cancellation && <SaleReturns expanded={(await searchParams).devolver === '1'} token={token} saleId={id} sale={data.sale} administrator={permissions.includes('returns')} />}
        </div>
      )}
    </main>
  );
}
