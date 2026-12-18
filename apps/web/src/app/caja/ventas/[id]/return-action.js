'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../../features/cashier/server';

export async function saveReturn(saleId, id, _, form) {
  const { token } = await cashierSession(false, 'returns');
  const decimal = key => String(form.get(key) || '0').trim().replace(',', '.');
  const result = await cashierData('/caja/ventas/' + encodeURIComponent(saleId) + '/devoluciones', {
    method: 'POST', token,
    input: {
      id, line: Number(form.get('line')), reason: form.get('reason'),
      quantity: decimal('quantity'), restock: form.has('restock'),
      loss: decimal('loss'), discount: decimal('discount'), replacement: decimal('replacement'),
    },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/caja/ventas/' + encodeURIComponent(saleId));
  return { success: true };
}
