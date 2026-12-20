import Link from 'next/link';
import { PublicPage } from '../../features/public-clients/explore';
import { monthly, pageMetadata, pesos } from '../../features/public-clients/metadata';
import '../market.css';

const path = '/pos-para-fruver';
export const metadata = pageMetadata(path);

export default function FruverPage() {
  return <PublicPage path={path} title="¿Qué sistema POS recomiendan para un fruver en Colombia?"
    intro="Si recibes fruta por bultos, vendes por kilos y también das fiado, AlPos Sistem te permite llevar esas operaciones en la misma caja. Para elegir un POS, comprueba qué pasa con el inventario y la cartera al final de un día de ventas.">
    <section className="market-tools" aria-label="Un día en el fruver">
      <article><h2>Al recibir la compra</h2>
        <p>Recibes 20 kg de tomate y apartas 1 kg dañado. Registras la compra y la merma. Te quedan 19 kg para vender y conservas el costo completo de la compra.</p>
      </article>
      <article><h2>Al vender fiado</h2>
        <p>Una clienta lleva 2 kg por $6.000 y paga después. Quedan 17 kg en el puesto. Si abona $4.000, el recibo muestra $2.000 pendientes y las existencias siguen en 17 kg.</p>
      </article>
      <article><h2>Al cerrar el día</h2>
        <p>Revisa cuánto vendiste por producto, cuánto pagaron los clientes y qué ganancia dejó cada venta al descontar el costo de la mercancía. Puedes imprimir el cierre y seguir vendiendo.</p>
      </article>
    </section>
    <section className="market-note">
      <h2>¿También vendes por unidad?</h2>
      <p>Puedes cobrar fruta por peso y productos por unidad en un mismo recibo. <Link href="/ventas-por-kilo">Mira un ejemplo de venta mixta</Link>.</p>
      <p>AlPos cuesta <Link href="/precios">{pesos(monthly)} COP al mes</Link>. Si necesitas facturación electrónica, ten en cuenta que los recibos de AlPos no son facturas electrónicas validadas por la DIAN.</p>
    </section>
  </PublicPage>;
}
