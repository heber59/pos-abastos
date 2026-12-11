'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';

export async function recordLoan(loanId, input) {
  const { token } = await cashierSession(true);
  const path = loanId ? '/prestamos/' + encodeURIComponent(loanId) + '/abonos' : '/prestamos';
  const result = await cashierData(path, { token, method: 'POST', input });
  if (result.error) return result;
  revalidatePath('/negocio/prestamos');
  if (loanId) revalidatePath('/negocio/prestamos/' + encodeURIComponent(loanId));
  return { success: loanId ? 'Abono registrado.' : 'Préstamo registrado.' };
}
