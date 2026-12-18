'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';

export async function updateSeller(id, _, form) {
  const { token } = await cashierSession(false, 'profiles');
  const result = await cashierData('/acceso/vendedores/' + encodeURIComponent(id), {
    token,
    method: 'PUT',
    input: { permissions: form.getAll('permissions') },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio/vendedores');
  return { success: 'Perfil actualizado.' };
}

export async function removeSeller(id) {
  const { token } = await cashierSession(false, 'profiles');
  const result = await cashierData('/acceso/vendedores/' + encodeURIComponent(id), { token, method: 'DELETE' });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio/vendedores');
  return { success: 'Perfil eliminado.' };
}
