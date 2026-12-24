'use server';

import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../features/cashier/server';

function value(form, key) {
  const input = form.get(key);
  return typeof input === 'string' ? input.trim() : '';
}

function decimal(form, key) {
  return value(form, key).replace(',', '.');
}

export async function saveCode(_, form) {
  const { token } = await cashierSession(false, 'products');
  const path = '/catalogo/productos/' + encodeURIComponent(value(form, 'productId'));
  const current = await cashierData(path, { token });
  if (current.error) return { error: current.error };
  const { name, formats, baseUnit, revision, code } = current.data;
  if ((code ?? '') !== value(form, 'previousCode')) return { error: 'El código cambió. Actualiza la página.' };
  const result = await cashierData(path, {
    method: 'PUT', token, input: { name, formats, baseUnit, revision, code: value(form, 'code') },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio', 'layout');
  revalidatePath('/caja', 'layout');
  return { success: 'Código actualizado.' };
}

export async function addProduct(_, form) {
  const { token } = await cashierSession(false, 'products');
  const result = await cashierData('/catalogo/productos', {
    method: 'POST', token,
    input: {
      name: value(form, 'name'), code: value(form, 'code'), baseUnit: 'g',
      formats: [{ id: 'kg', name: 'Kilogramo', kind: 'fixed', factorToBase: '1000',
        saleEnabled: true }],
    },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/caja/preparacion');
  revalidatePath('/negocio', 'layout');
  return { success: 'Producto creado.' };
}

export async function uploadImage(_, form) {
  const { token } = await cashierSession(false, 'products');
  const file = form.get('image');
  if (!(file instanceof File) || !file.size || file.size > 131072
    || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return { error: 'Selecciona una imagen JPEG, PNG o WebP de hasta 128 KiB.' };
  }
  const product = encodeURIComponent(value(form, 'productId'));
  const result = await cashierData('/caja/productos/' + product + '/imagen', {
    method: 'PUT', token,
    input: { contentType: file.type, data: Buffer.from(await file.arrayBuffer()).toString('base64') },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/caja');
  return { success: 'Imagen guardada.' };
}

export async function enableCash() {
  const { token } = await cashierSession(false, 'payments');
  const result = await cashierData('/caja/efectivo', { method: 'POST', token, input: {} });
  if (result.error) return { error: result.error };
  revalidatePath('/caja/preparacion');
  revalidatePath('/negocio/pagos');
  revalidatePath('/caja');
  return { success: 'Efectivo habilitado.' };
}

export async function enableTransfer(_, form) {
  const { token } = await cashierSession(false, 'payments');
  const result = await cashierData('/caja/transferencia', {
    method: 'POST', token, input: { destinationId: value(form, 'destinationId') },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/caja/preparacion');
  revalidatePath('/negocio/pagos');
  revalidatePath('/caja');
  return { success: 'Destino de transferencia habilitado.' };
}

export async function addPurchase(_, form) {
  const { token } = await cashierSession(false, 'inventory');
  const purchaseId = value(form, 'purchaseId');
  const lineCost = decimal(form, 'cost');
  const date = value(form, 'date');
  const line = { productId: value(form, 'productId'), unit: value(form, 'unit'),
    quantity: decimal(form, 'quantity'), lineCost,
    ...(decimal(form, 'loss') && { loss: decimal(form, 'loss'), destination: value(form, 'destination') }) };
  const supplierId = value(form, 'supplierId');
  if (supplierId) {
    const order = await cashierData('/prestamos/pedidos', {
      method: 'POST', token,
      input: { purchaseId, supplierId, date, dueDate: value(form, 'dueDate'), line, received: form.get('received') === 'yes' },
    });
    if (order.error) return { error: order.error, ambiguous: order.ambiguous };
    for (const path of ['/negocio/cartera', '/negocio', '/caja']) revalidatePath(path);
    return { success: 'Compra a crédito registrada en Cartera.',
      purchaseId: form.get('received') === 'yes' ? purchaseId : null };
  }
  const result = await cashierData('/caja/compras', {
    method: 'POST', token,
    input: { purchaseId, date, paidAmount: lineCost, lines: [line] },
  });
  if (result.status === 409) {
    const saved = await cashierData('/caja/compras/' + encodeURIComponent(purchaseId), { token });
    if (saved.error) return { error: result.error, ambiguous: saved.ambiguous };
    const { purchase } = saved.data;
    const [storedLine] = purchase.lines;
    if (purchase.date !== date || purchase.lines.length !== 1 || purchase.payment.status !== 'paid'
      || storedLine.movement.productId !== line.productId || storedLine.movement.formatId !== line.unit
      || normalizeDecimal(storedLine.movement.quantity) !== normalizeDecimal(line.quantity)
      || normalizeDecimal(storedLine.loss?.quantity ?? '0') !== normalizeDecimal(line.loss ?? '0')
      || (storedLine.loss && storedLine.loss.destination !== line.destination)
      || normalizeDecimal(storedLine.lineCost) !== normalizeDecimal(lineCost)) {
      return { error: 'La referencia de compra corresponde a otra operación.' };
    }
  } else if (result.error) {
    return { error: result.error, ambiguous: result.ambiguous };
  }
  revalidatePath('/caja');
  revalidatePath('/negocio');
  return { success: 'Compra registrada.', purchaseId };
}

function normalizeDecimal(amount) {
  const [whole, fraction = ''] = amount.split('.');
  return whole.replace(/^0+(?=\d)/, '') + '.' + fraction.replace(/0+$/, '');
}

export async function findCustomer(_, form) {
  const { token } = await cashierSession();
  const documentNumber = value(form, 'documentNumber');
  const result = await cashierData('/caja/clientes?' + new URLSearchParams({ documentNumber }), { token });
  if (result.error) return { error: result.error };
  return { customers: result.data.map(({ id, name }) => ({ id, name })), documentNumber };
}

export async function createCustomer(documentNumber, _, form) {
  const { token } = await cashierSession();
  const result = await cashierData('/caja/clientes', {
    method: 'POST', token, input: { name: value(form, 'name'), documentNumber,
      email: value(form, 'email') || undefined, contact: value(form, 'contact') || undefined },
  });
  if (result.error) return { error: result.error };
  return { customer: { id: result.data.id, name: result.data.name } };
}

export async function confirmSale(_, form) {
  const { token } = await cashierSession();
  const file = form.get('transferPhoto');
  let photo;
  if (file instanceof File && file.size) {
    if (file.size > 65536 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return { error: 'Adjunta una foto JPEG, PNG o WebP de hasta 64 KiB.' };
    }
    photo = { contentType: file.type, data: Buffer.from(await file.arrayBuffer()).toString('base64') };
  }
  const result = await cashierData('/caja/ventas', {
    method: 'POST', token,
    input: {
      saleId: value(form, 'saleId'), customerId: value(form, 'customerId') || null,
      destinationId: value(form, 'destinationId') || undefined,
      dueDate: value(form, 'dueDate') || undefined,
      photo,
      cashAmount: value(form, 'cashAmount') || undefined,
      transferAmount: value(form, 'transferAmount') || undefined,
      lines: form.getAll('productId').map((productId, i) => ({
        productId, formatId: form.getAll('formatId')[i],
        quantity: String(form.getAll('quantity')[i]).trim().replace(',', '.'),
        totalPrice: form.getAll('totalPrice')[i],
      })),
    },
  });
  if (result.error) return { error: result.error, ambiguous: result.ambiguous };
  return { saleId: result.data.saleId };
}
