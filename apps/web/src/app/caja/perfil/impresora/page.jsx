import Link from 'next/link';
import { cashierSession, cashierBrand } from '../../../../features/cashier/server';
import { ReceiptDelivery } from '../../ventas/[id]/receipt-delivery';
import '../../ventas/[id]/receipt.css';

export default async function PrinterTest() {
  const { token } = await cashierSession();
  const brand = await cashierBrand(token);
  const logo = /^data:image\/(jpeg|png|webp);base64,/.test(brand?.logoReference) ? brand.logoReference : null;
  const rows = [
    { kind: 'merchant', text: brand?.name || 'AlPos' },
    { kind: 'heading', text: 'PRUEBA · SIN VALOR COMERCIAL' },
    { kind: 'item', text: 'Piña · 1,5 kg', amount: '$ 4.500' },
    { kind: 'item', text: 'Limón · 2 kg', amount: '$ 6.000' },
    { kind: 'total', text: 'Total', amount: '$ 10.500' },
    { kind: 'footer', text: 'Fin de prueba · 0123456789' },
  ];
  return (
    <main className="page-content till receipt-page">
      <nav><Link href="/caja/perfil">Volver al perfil</Link></nav>
      <div className="receipt-layout">
        <article className="receipt-paper">
          {rows.map(({ kind, text, amount }) => {
            const Tag = kind === 'heading' ? 'h1' : 'div';
            return <Tag key={kind + text} className={'ticket-' + (amount && kind === 'item' ? 'amount' : kind)}>
              {kind === 'merchant' && logo && <img className="ticket-logo" src={logo} alt="" />}
              <span>{text}</span>{amount && <strong>{amount}</strong>}
            </Tag>;
          })}
        </article>
        <section className="demo-card receipt-actions">
          <h2>Probar impresora</h2>
          <p>Este ejemplo no registra ventas ni modifica el inventario.</p>
          <p>Para la PT-210 usa papel de 58 mm. En Android, vincúlala por Bluetooth y configura RawBT en ESC/POS de 384 puntos.</p>
          <p>En PC elige la impresora instalada. En iPhone o iPad necesitas una impresora AirPrint o una app compatible con el PDF.</p>
          <ReceiptDelivery rows={rows} id="prueba" src={logo} />
          <p>Comprueba el logo, las tildes, el total y los diez dígitos de la última línea antes de repetir.</p>
        </section>
      </div>
    </main>
  );
}
