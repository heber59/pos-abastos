'use server';

import { cashierData, cashierSession } from '../../../../features/cashier/server';

export async function sendReceiptEmail(id, purchase) {
  const { token } = await cashierSession(false, purchase ? ['inventory', 'payables'] : ['sales', 'loans']);
  const result = await cashierData((purchase ? '/caja/compras/' : '/caja/ventas/') + encodeURIComponent(id) + '/correo', {
    token, method: 'POST', input: {}, timeout: 20_000,
  });
  if (result.data) return { success: 'Recibo enviado por correo.' };
  if (result.status === 503) return { error: 'El envío de correos no está configurado.' };
  if (result.status === 502) return { error: 'No se pudo enviar el correo. Puedes volver a intentarlo.' };
  if (result.ambiguous) return { error: 'No se pudo confirmar el envío. Comprueba si el destinatario recibió el correo.' };
  return { error: result.error };
}
