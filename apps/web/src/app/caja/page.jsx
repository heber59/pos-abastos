import Link from 'next/link';
import { cashierData, cashierSession } from '../../features/cashier/server';
import { Cashier } from './cashier';

export default async function CashierPage() {
  const { token, administrator } = await cashierSession();
  const [stock, cash] = await Promise.all([
    cashierData('/caja/productos', { token }),
    cashierData('/caja/efectivo', { token }),
  ]);
  return (
    <main className="page-content till">
      <nav aria-label="Caja">
        <Link href={administrator ? '/negocio' : '/acceso'}>{administrator ? 'Mi negocio' : 'Mi sesión'}</Link>
        {administrator && <Link href="/caja/preparacion">Preparar caja</Link>}
      </nav>
      <h1>Caja</h1>
      {stock.error || cash.error
        ? <p className="catalog-error" role="alert">{stock.error ?? cash.error}</p>
        : <Cashier products={stock.data} cashAvailable={Boolean(cash.data.method)} />}
    </main>
  );
}
