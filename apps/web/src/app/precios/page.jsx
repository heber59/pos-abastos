import { PublicPage } from '../../features/public-clients/explore';
import { monthly, pageMetadata, pesos, pricingSchema, setup } from '../../features/public-clients/metadata';
import '../market.css';

const path = '/precios';
export const metadata = pageMetadata(path);

export default function PricingPage() {
  return <PublicPage path={path} title="Precios de AlPos Sistem"
    intro="Paga la plataforma mes a mes. Puedes configurarla por tu cuenta o contratar una visita para que dejemos tu negocio listo para vender.">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pricingSchema }} />
    <section className="market-prices" aria-label="Precios en pesos colombianos">
      <article>
        <strong className="market-label">Plataforma</strong>
        <h2>Mensualidad</h2>
        <p><b>{pesos(monthly)}</b> COP al mes</p>
        <p>Vende por peso o unidad, lleva el inventario, registra compras, fiados y abonos, comparte recibos y consulta las ganancias de tu negocio.</p>
      </article>
      <article id="asesoria">
        <strong className="market-label">Servicio opcional</strong>
        <h2>Asesoría y configuración</h2>
        <p><b>{pesos(setup)}</b> COP · Pago único</p>
        <p>Visitamos tu negocio, estudiamos cómo compras y vendes y revisamos contigo qué necesitas. Configuramos la plataforma, cargamos el inventario inicial y registramos tus clientes y proveedores.</p>
      </article>
    </section>
    <section className="market-note">
      <h2>¿Cuánto pagas al empezar?</h2>
      <p>Si haces la configuración, pagas {pesos(monthly)} COP por el primer mes. Con la visita y la configuración incluidas, el primer mes suma {pesos(monthly + setup)} COP. A partir del segundo mes solo pagas la mensualidad de {pesos(monthly)} COP.</p>
    </section>
  </PublicPage>;
}
