import { notFound } from 'next/navigation';
import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { Preparation } from '../../caja/preparacion/preparation';

const titles = new Map([
  ['productos', 'Productos'],
  ['inventario', 'Inventario'],
  ['pagos', 'Medios de pago'],
]);

export default async function BusinessSection({ params }) {
  const { section } = await params;
  const title = titles.get(section);
  if (!title) notFound();
  const { token } = await cashierSession(true);
  const payments = section === 'pagos';
  const suppliers = section === 'inventario' ? await cashierData('/prestamos/proveedores', { token }) : null;
  const result = await cashierData(payments ? '/caja/medios-pago' : '/caja/productos', { token });

  return (
    <main className="page-content till">
      <div className="till-title">
        <h1>{title}</h1>
        {section === 'inventario' && <Link href="/negocio#stock">Consultar existencias <span aria-hidden="true">→</span></Link>}
      </div>
      {result.error ? <p className="catalog-error" role="alert">{result.error}</p> : (
        <Preparation section={section} products={payments ? [] : result.data} suppliers={suppliers?.data}
          paymentOptions={payments ? result.data : undefined} />
      )}
    </main>
  );
}
