import Link from 'next/link';
import { Explore } from '../../features/public-clients/explore';
import { LegalLinks, WhatsAppLinks } from '../../features/public-clients/legal';
import { pageMetadata } from '../../features/public-clients/metadata';
import '../market.css';

export const metadata = pageMetadata('/sistema-pos');

export default function ProductPage() {
  return <main className="page-content market product-guide">
    <Link href="/">← AlPos Sistem</Link>
    <h1>Un sistema POS para tu fruver o tienda en Colombia</h1>
    <p>AlPos Sistem, también conocido como AlPos, reúne las ventas, las existencias y los saldos de tu negocio. Puedes usarlo desde el navegador de un celular, una tablet o un computador.</p>
    <section className="market-tools" aria-label="Ejemplos de uso">
      <article>
        <h2>Del bulto al kilo</h2>
        <p>Recibes 20 kg de tomate y vendes 1,5 kg. AlPos descuenta el peso de la venta y quedan 18,5 kg disponibles. Si vendes por bandeja, configura su equivalencia en el catálogo.</p>
      </article>
      <article>
        <h2>De la bodega a la tienda</h2>
        <p>Si administras las dos sedes, vincula la bodega a la tienda y traslada 2 kg de pera. Una sede registra la salida y la otra la entrada, sin generar un cobro. La bodega también puede vender directamente.</p>
      </article>
      <article>
        <h2>Ventas de contado y fiadas</h2>
        <p>Para una venta rápida, cobra e imprime el recibo sin registrar al cliente. Si vendes fiado, selecciona su ficha, fija el vencimiento y consulta los abonos en Préstamos.</p>
      </article>
    </section>
    <section className="market-questions">
      <h2>Preguntas de comerciantes</h2>
      <details><summary>¿Sirve para una tienda que vende por unidad?</summary>
        <p>Sí. Puedes manejar productos por unidad o por peso, con sus presentaciones de venta. Es útil para tiendas, minimercados, fruterías y negocios de líchigo.</p></details>
      <details><summary>¿Qué ocurre si un proveedor entrega menos de lo pedido?</summary>
        <p>En una compra a crédito pendiente, registra en Cartera lo que recibiste y explica el faltante. El inventario y el costo se ajustan a la cantidad recibida.</p></details>
      <details><summary>¿Puedo imprimir desde una tablet?</summary>
        <p>Puedes usar la impresión del sistema. En Android hay una opción para impresoras térmicas de 58 mm mediante RawBT. Comprueba la compatibilidad con tu equipo antes de contratar.</p></details>
      <details><summary>¿El recibo es una factura electrónica?</summary>
        <p>AlPos genera un comprobante de la operación. Esta versión no emite facturas electrónicas validadas por la DIAN.</p></details>
    </section>
    <Explore current="/sistema-pos" />
    <section className="market-contact">
      <div><h2>Prueba AlPos con tus productos</h2><p>Cuéntanos qué vendes y cómo lo empacas. Podemos mostrarte el flujo de compra y venta con un ejemplo de tu negocio.</p></div>
      <address><WhatsAppLinks /></address>
    </section>
    <LegalLinks />
  </main>;
}
