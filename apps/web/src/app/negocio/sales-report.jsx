import Link from 'next/link';
import { ReceiptDelivery } from '../caja/ventas/[id]/receipt-delivery';
import '../caja/ventas/[id]/receipt.css';
import { reportRows } from './report-rows';

export function SalesReport({ report, brand, period, gains }) {
  const rows = reportRows(report, brand?.name, gains);
  const logo = /^data:image\/(jpeg|png|webp);base64,/.test(brand?.logoReference) ? brand.logoReference : null;
  return (
    <main className="page-content till receipt-page">
      <nav><Link href={'/negocio?periodo=' + period}>Volver al resumen</Link></nav>
      <div className="receipt-layout">
        <article className="receipt-paper">
          {rows.map(({ kind, text, amount }, index) => {
            const Tag = kind === 'heading' ? 'h1' : kind === 'section' ? 'h2' : 'div';
            return <Tag className={'ticket-' + kind} key={index}>
              {kind === 'merchant' && logo && <img className="ticket-logo" src={logo} alt="" />}
              <span>{text}</span>{amount && <strong>{amount}</strong>}
            </Tag>;
          })}
        </article>
        <section className="demo-card receipt-actions">
          <h2>Compartir informe</h2>
          <p>Puedes seguir vendiendo y generar otro corte cuando quieras.</p>
          <ReceiptDelivery rows={rows} id={(gains ? 'ganancias-' : 'cierre-') + period + '-' + report.start} src={logo} />
          <Link href="/caja">Volver a ventas</Link>
        </section>
      </div>
    </main>
  );
}
