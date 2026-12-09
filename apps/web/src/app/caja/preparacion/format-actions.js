'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { formatAmount, scaleDecimal } from './format-amount';

export async function saveProductFormat(expectedFormat, form) {
  const productId = form.get('productId');
  const remove = form.get('operation') === 'remove';
  const name = String(form.get('formatName') ?? '').trim();
  const amount = String(form.get('amount') ?? '').trim().replace(',', '.');
  if (!productId) return { error: 'Selecciona un producto.' };
  const formatId = expectedFormat?.id ?? form.get('newFormatId');
  if (!expectedFormat && (typeof formatId !== 'string'
    || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(formatId))) {
    return { error: 'No se pudo identificar el nuevo formato.' };
  }
  if (!remove && (!name || !/^\d+(?:\.\d+)?$/.test(amount) || !/[1-9]/.test(amount))) {
    return { error: 'Escribe un nombre y una equivalencia mayor que cero.' };
  }

  const { token } = await cashierSession(true);
  const url = '/catalogo/productos/' + encodeURIComponent(productId);
  const current = await cashierData(url, { token });
  if (current.error) return { error: current.error };
  const { name: productName, baseUnit, formats, revision } = current.data;
  if (expectedFormat) {
    const saved = formats.find(({ id }) => id === expectedFormat.id);
    if (!saved || saved.kind !== 'fixed' || (baseUnit === 'g' && saved.id === 'kg')
      || saved.name !== expectedFormat.name || formatAmount(saved, baseUnit) !== expectedFormat.amount
      || saved.purchaseEnabled !== expectedFormat.purchaseEnabled || saved.saleEnabled !== expectedFormat.saleEnabled) {
      return { error: 'El formato cambió. Vuelve a seleccionarlo para editarlo.' };
    }
  } else if (remove) {
    return { error: 'Selecciona un formato para eliminar.' };
  }

  const changed = {
    id: formatId,
    name,
    kind: 'fixed',
    factorToBase: scaleDecimal(amount, baseUnit === 'g' ? 3 : 0),
    purchaseEnabled: expectedFormat?.purchaseEnabled ?? true,
    saleEnabled: expectedFormat?.saleEnabled ?? true,
  };
  const created = !expectedFormat && formats.find(({ id }) => id === changed.id);
  if (created && (created.kind !== 'fixed' || created.name !== changed.name
    || created.factorToBase !== changed.factorToBase
    || !created.purchaseEnabled || !created.saleEnabled)) {
    return { error: 'Ya se registró otro formato con esta referencia.' };
  }
  const updated = remove ? formats.filter(({ id }) => id !== changed.id)
    : expectedFormat ? formats.map((format) => format.id === changed.id ? changed : format)
      : [...formats, changed];
  if (!created) {
    const result = await cashierData(url, {
      method: 'PUT', token, input: { name: productName, baseUnit, revision, formats: updated },
    });
    if (result.error) return { error: result.error };
  }
  revalidatePath('/caja');
  revalidatePath('/caja/preparacion');
  revalidatePath('/negocio', 'layout');
  return { success: remove ? 'Formato eliminado.' : expectedFormat ? 'Formato actualizado.' : 'Formato creado.' };
}
