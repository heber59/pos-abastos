import { cashierData, cashierSession } from '../../features/cashier/server';
import { Cashier } from './cashier';

export default async function CashierPage() {
  const { token } = await cashierSession();
  const [stock, payments] = await Promise.all([
    cashierData('/caja/productos', { token }),
    cashierData('/caja/medios-pago', { token }),
  ]);
  return (
    <main className="page-content till">
      <h1>Ventas</h1>
      {stock.error || payments.error
        ? <p className="catalog-error" role="alert">{stock.error ?? payments.error}</p>
        : <Cashier products={stock.data} paymentOptions={payments.data} />}
    </main>
  );
}
