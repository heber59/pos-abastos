'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';

export async function saveStock(id, input) {
  const { token } = await cashierSession();
  const path = '/caja/entradas-stock' + (id ? '/' + encodeURIComponent(id) : '');
  const result = await cashierData(path, { token, method: id ? 'PUT' : 'POST', input });
  if (result.error) return result;
  revalidatePath('/caja');
  revalidatePath('/caja/stock');
  revalidatePath('/negocio');
  return { success: id ? 'Entrada corregida.' : 'Stock agregado.' };
}
