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
  const result = await cashierData(payments ? '/caja/efectivo' : '/caja/productos', { token });

  return (
    <main className="page-content till">
      <h1>{title}</h1>
      {section === 'inventario' && (
        <p><Link href="/negocio#stock">Consultar existencias</Link></p>
      )}
      {result.error ? <p className="catalog-error" role="alert">{result.error}</p> : (
        <Preparation section={section} products={payments ? [] : result.data}
          cashAvailable={payments && Boolean(result.data.method)} />
      )}
    </main>
  );
}
