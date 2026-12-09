import { cashierData, cashierSession } from '../../features/cashier/server';
import { Cashier } from './cashier';

export default async function CashierPage() {
  const { token } = await cashierSession();
  const [stock, cash] = await Promise.all([
    cashierData('/caja/productos', { token }),
    cashierData('/caja/efectivo', { token }),
  ]);
  return (
    <main className="page-content till">
      <h1>Ventas</h1>
      {stock.error || cash.error
        ? <p className="catalog-error" role="alert">{stock.error ?? cash.error}</p>
        : <Cashier products={stock.data} cashAvailable={Boolean(cash.data.method)} />}
    </main>
  );
}
