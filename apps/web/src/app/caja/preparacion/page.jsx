import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { Preparation } from './preparation';

export default async function PreparationPage() {
  const { token } = await cashierSession(true);
  const [stock, cash] = await Promise.all([
    cashierData('/caja/productos', { token }),
    cashierData('/caja/efectivo', { token }),
  ]);
  return (
    <main className="page-content till">
      <Link href="/caja">Volver a caja</Link>
      <h1>Preparar caja</h1>
      {stock.error || cash.error ? <p className="catalog-error" role="alert">{stock.error ?? cash.error}</p>
        : <Preparation products={stock.data} cashAvailable={Boolean(cash.data.method)} />}
    </main>
  );
}
