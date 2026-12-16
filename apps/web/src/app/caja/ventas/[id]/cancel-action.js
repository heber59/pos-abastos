'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../../features/cashier/server';

export async function cancelSale(saleId, _, form) {
  const { token } = await cashierSession(false, 'sales');
  const reason = String(form.get('reason') ?? '').trim();
  if (!reason || reason.length > 500) return { error: 'Escribe un motivo de 1 a 500 caracteres.' };
  if (form.get('confirmed') !== 'on') return { error: 'Confirma que los productos están en el negocio.' };
  const result = await cashierData('/caja/ventas/' + encodeURIComponent(saleId) + '/cancelar', {
    method: 'POST', token, input: { reason, confirmed: true },
  });
  if (result.data?.cancelled || result.ambiguous || result.status === 409) {
    revalidatePath('/caja', 'layout');
    revalidatePath('/negocio', 'layout');
  }
  if (result.data?.cancelled) return { cancelled: true };
  return { error: result.error || 'No se pudo confirmar la cancelación. Revisa el historial.' };
}
