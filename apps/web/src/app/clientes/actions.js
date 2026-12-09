'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../features/cashier/server';

export async function registerCustomer(_, form) {
  return saveCustomer(null, form);
}

export async function updateCustomer(id, _, form) {
  return saveCustomer(id, form);
}

async function saveCustomer(id, form) {
  const { token } = await cashierSession();
  const input = Object.fromEntries(['name', 'documentNumber', 'email', 'contact'].map((key) => [
    key, String(form.get(key) ?? '').trim(),
  ]));
  const result = await cashierData(id ? '/caja/clientes/' + encodeURIComponent(id) : '/caja/clientes', {
    method: id ? 'PUT' : 'POST', token, input,
  });
  if (result.error) return { error: result.error, input };
  revalidatePath('/clientes');
  return { success: id ? 'Cliente actualizado.' : 'Cliente registrado.' };
}

export async function removeCustomer(id) {
  const { token } = await cashierSession(true);
  const result = await cashierData('/caja/clientes/' + encodeURIComponent(id), { method: 'DELETE', token });
  if (result.error) return { error: result.error };
  revalidatePath('/clientes');
  return { success: 'Cliente eliminado.' };
}
