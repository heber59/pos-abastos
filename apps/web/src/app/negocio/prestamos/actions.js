'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';

export async function recordLoan(loanId, input) {
  const { token } = await cashierSession(false, ['payables', 'loans']);
  const path = '/prestamos/' + encodeURIComponent(loanId) + '/abonos';
  const result = await cashierData(path, { token, method: 'POST', input });
  if (result.error) return result;
  revalidatePath('/negocio/prestamos');
  revalidatePath('/negocio/cartera');
  revalidatePath('/negocio/prestamos/' + encodeURIComponent(loanId));
  return { success: 'Abono registrado.' };
}

export async function processOrder(id, kind, _, form) {
  const { token } = await cashierSession(false, ['payables', 'loans']);
  const receipt = kind === 'receive';
  const reason = String(form.get('reason') ?? '').trim();
  const loss = String(form.get('loss') ?? '').trim().replace(',', '.');
  const input = receipt ? {
    quantity: String(form.get('quantity')).trim().replace(',', '.'),
    ...(reason && { reason }),
    ...(loss && { loss, destination: form.get('destination') }),
  } : { kind, reason };
  const path = '/prestamos/' + encodeURIComponent(id) + (receipt ? '/recibir' : '/cierre');
  const result = await cashierData(path, { token, method: 'POST', input });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio', 'layout');
  revalidatePath('/caja', 'layout');
  return { success: receipt ? 'Mercancía recibida.' : 'Cuenta cerrada.' };
}
