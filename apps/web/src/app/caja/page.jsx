import { cashierData, cashierSession } from '../../features/cashier/server';
import { Cashier } from './cashier';

export default async function CashierPage() {
  const { token, permissions } = await cashierSession(false, 'sales');
  const [stock, payments] = await Promise.all([
    cashierData('/caja/productos?venta=1', { token }),
    cashierData('/caja/medios-pago', { token }),
  ]);
  return (
    <main className="page-content till sales-workspace">
      <h1>Ventas</h1>
      {stock.error || payments.error
        ? <p className="catalog-error" role="alert">{stock.error ?? payments.error}</p>
        : <Cashier products={stock.data} paymentOptions={payments.data} canCreateCustomer={permissions.includes('customers')} />}
    </main>
  );
}
