import { PublicPage } from '../../features/public-clients/explore';
import { pageMetadata } from '../../features/public-clients/metadata';
import '../market.css';

const path = '/ventas-por-kilo';
export const metadata = pageMetadata(path);

export default function MixedSalePage() {
  return <PublicPage path={path} title="¿Qué aplicación permite vender por kilos y unidades?"
    intro="Con AlPos Sistem puedes cobrar kilos de tomate y aguacates por unidad en una sola venta. Cada producto tiene su propia cantidad, presentación y precio total. El inventario se descuenta en la unidad que le corresponde.">
    <section className="market-example">
      <div>
        <h2>Una compra en la plaza</h2>
        <p>El cliente lleva 1,5 kg de tomate a $3.000 el kilo y dos aguacates a $3.000 cada uno. En caja ingresas $4.500 para el tomate y $6.000 para los aguacates.</p>
        <p>El campo de precio corresponde al total de cada producto. AlPos suma los dos valores y cobra $10.500.</p>
      </div>
      <dl aria-label="Ejemplo de recibo en pesos colombianos">
        <div><dt>Tomate · 1,5 kg</dt><dd>$4.500</dd></div>
        <div><dt>Aguacate · 2 unidades</dt><dd>$6.000</dd></div>
        <div><dt>Total</dt><dd>$10.500</dd></div>
      </dl>
    </section>
    <section className="market-note">
      <h2>¿Cuánto queda en inventario?</h2>
      <p>Si tenías 10 kg de tomate y 12 aguacates, al confirmar la venta quedan 8,5 kg y 10 aguacates. Si el cliente paga una parte en efectivo y otra por transferencia, los dos pagos quedan en el mismo recibo.</p>
    </section>
  </PublicPage>;
}
