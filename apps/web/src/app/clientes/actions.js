'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../features/cashier/server';

export async function registerCustomer(_, form) {
  const { token } = await cashierSession();
  const input = Object.fromEntries(['name', 'documentNumber', 'email', 'contact'].map((key) => [
    key, String(form.get(key) ?? '').trim(),
  ]));
  const result = await cashierData('/caja/clientes', { method: 'POST', token, input });
  if (result.error) return { error: result.error, input };
  revalidatePath('/clientes');
  return { success: 'Cliente registrado.' };
}
