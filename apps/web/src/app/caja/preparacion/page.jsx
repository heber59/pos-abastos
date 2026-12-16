import { cashierData, cashierSession } from '../../../features/cashier/server';
import { Preparation } from './preparation';

export default async function PreparationPage() {
  const { token } = await cashierSession(true);
  const [stock, payments, suppliers] = await Promise.all([
    cashierData('/caja/productos', { token }),
    cashierData('/caja/medios-pago', { token }),
    cashierData('/prestamos/proveedores', { token }),
  ]);
  return (
    <main className="page-content till">
      <h1>Productos, inventario y medios de pago</h1>
      {stock.error || payments.error ? <p className="catalog-error" role="alert">{stock.error ?? payments.error}</p>
        : <Preparation products={stock.data} paymentOptions={payments.data} suppliers={suppliers.data} />}
    </main>
  );
}
