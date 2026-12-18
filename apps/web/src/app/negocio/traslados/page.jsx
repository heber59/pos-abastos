import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { TransferForm, WarehouseForm } from './transfer-form';

async function link(_, form) {
  'use server';
  const { token } = await cashierSession(false, 'transfers');
  const input = { source: form.get('source'), destination: form.get('destination') };
  const result = await cashierData('/caja/traslados/vinculos', { method: 'POST', token, input });
  if (result.error) return { error: result.error };
  revalidatePath('/', 'layout');
  return { success: true };
}

async function transfer(_, form) {
  'use server';
  const { token } = await cashierSession(false, 'transfers');
  const input = Object.fromEntries(['source', 'destination', 'product', 'targetProduct', 'unit', 'transferId']
    .map(key => [key, form.get(key)]));
  input.quantity = String(form.get('quantity')).trim().replace(',', '.');
  const result = await cashierData('/caja/traslados', { method: 'POST', token, input });
  if (result.error) return { error: result.error, reference: input.transferId };
  revalidatePath('/negocio', 'layout');
  revalidatePath('/caja', 'layout');
  return { success: result.data.transferId, reference: randomUUID() };
}

export default async function TransfersPage() {
  const { token } = await cashierSession(false, 'transfers');
  const { data, error } = await cashierData('/caja/traslados', { token });
  const source = data?.businesses.find(business => business.id === data.businessId);
  const destinations = data?.businesses.filter(business => business.linked);
  const candidates = data?.businesses.filter(b => b.id !== data.businessId && !b.linked && !b.warehouse);
  return (
    <main className="page-content till">
      <h1>Traslados de inventario</h1>
      {error ? <p role="alert">{error}</p> : source?.shop
        ? <p>Este negocio recibe mercancía. Para trasladarla, cambia a la bodega desde tu perfil.</p>
        : !source || (!destinations.length && !candidates.length)
        ? <p>Para trasladar productos debes administrar al menos dos negocios con la misma cuenta.</p>
        : <section className="demo-card till-panel">
            {destinations.length > 0 && <TransferForm key={source.id} source={source} destinations={destinations}
              action={transfer} initialId={randomUUID()} />}
            {candidates.length > 0 && <details open={!destinations.length}>
              <summary>Vincular bodega y tienda</summary>
              <WarehouseForm key={source.id} action={link} source={source} candidates={candidates} />
            </details>}
          </section>}
    </main>
  );
}
