'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { sessionCookie } from '../../features/access/server';
import { platformRequest, readPlatformSession } from '../../features/platform/server';

const unavailable = 'El servicio de plataforma no está disponible. Vuelve a intentarlo.';

function field(form, name) {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export async function operatorLogout() {
  const cookie = await sessionCookie('platform');
  if (cookie.token) {
    const response = await platformRequest('sesion', { method: 'DELETE', token: cookie.token });
    if (response?.status !== 204 && response?.status !== 401) return { error: unavailable };
  }
  cookie.clear();
  return { home: '/' };
}

async function operatorToken() {
  const { kind, cookie } = await readPlatformSession();
  if (kind === 'anonymous') redirect('/acceso');
  return kind === 'active' ? cookie.token : null;
}

function readRecipient(form) {
  const days = Number(field(form, 'days'));
  const email = field(form, 'email');
  if (!email || email.length > 254 || !Number.isInteger(days) || days < 1 || days > 30) return null;
  return { email, expiresAt: new Date(Date.now() + days * 86400000).toISOString() };
}

async function updateBusiness(path, input, message, sendsInvitation = false) {
  const token = await operatorToken();
  if (!token) return { error: unavailable };
  const response = await platformRequest(path, { method: 'POST', token, input });
  if (response?.status === 401) redirect('/acceso');
  revalidatePath('/plataforma');
  if (response?.status === 503 && sendsInvitation) {
    return { error: 'La entrega de invitaciones no está disponible. Revisa el proveedor de correo y el estado del negocio.' };
  }
  if (response?.status === 404 || response?.status === 409) {
    return { error: 'La operación no está disponible para ese negocio. Revisa su estado.' };
  }
  if (response?.status === 400) return { error: 'Revisa los datos de la invitación.' };
  if (!response?.ok) return { error: unavailable };
  return { success: message };
}

export async function linkAccount(_, form) {
  const token = await operatorToken();
  if (!token) return { error: unavailable };
  const id = field(form, 'businessId');
  const sourceBusinessId = field(form, 'sourceBusinessId');
  const login = field(form, 'login');
  const role = field(form, 'role');
  if (!id || !sourceBusinessId || !login || !['seller', 'administrator'].includes(role)) {
    return { error: 'Completa los códigos de negocio, el usuario y el rol.' };
  }
  if (id === sourceBusinessId) return { error: 'Elige un negocio de destino distinto al de origen.' };
  const response = await platformRequest('negocios/' + encodeURIComponent(id) + '/vincular', {
    method: 'POST', token, input: { sourceBusinessId, login, role },
  });
  if (response?.status === 401) redirect('/acceso');
  if (response?.status === 400) return { error: 'Revisa los códigos, el usuario y el rol.' };
  if (response?.status === 404) return { error: 'Comprueba que la cuenta esté activa en el origen y el destino ya tenga personal.' };
  if (response?.status === 409) return { error: 'Ese usuario ya existe en el negocio de destino.' };
  if (!response?.ok) return { error: unavailable };
  revalidatePath('/plataforma');
  return { success: `Vinculaste a ${login} a ${id} como ${role === 'seller' ? 'vendedor' : 'administrador'}.` };
}

export async function createForAdministrator(sourceBusinessId, _, form) {
  const token = await operatorToken();
  if (!token) return { error: unavailable };
  const login = field(form, 'login');
  const businessId = field(form, 'businessId');
  const businessName = field(form, 'businessName');
  if (!login || !businessId || !businessName) return { error: 'Completa los datos del negocio y del administrador.' };
  const response = await platformRequest('negocios/nuevo-con-administrador', {
    method: 'POST', token, input: { sourceBusinessId, login, businessId, businessName },
  });
  if (response?.status === 401) redirect('/acceso');
  if (response?.status === 400) return { error: 'Revisa el identificador y el nombre del negocio.' };
  if (response?.status === 404) return { error: 'El administrador ya no está disponible. Actualiza la lista de negocios.' };
  if (response?.status === 409) return { error: 'Ese identificador ya existe. Elige uno para el nuevo negocio.' };
  if (!response?.ok) return { error: unavailable };
  revalidatePath('/plataforma');
  return { success: `Creaste ${businessName} (${businessId}). ${login} ya puede elegirlo en el selector de negocios.` };
}

export async function inviteBusiness(_, form) {
  const recipient = readRecipient(form);
  const businessId = field(form, 'businessId');
  const businessName = field(form, 'businessName');
  if (!recipient || !businessId || !businessName) return { error: 'Completa los datos del negocio y de la invitación.' };
  return updateBusiness('negocios', { ...recipient, businessId, businessName }, 'Invitación enviada.', true);
}

export async function resendInvitation(id, _, form) {
  const recipient = readRecipient(form);
  if (!recipient) return { error: 'Completa el correo y la vigencia de la invitación.' };
  return updateBusiness('negocios/' + encodeURIComponent(id) + '/reenviar',
    recipient, 'Nueva invitación enviada.', true);
}

export async function revokeInvitation(id, _, form) {
  if (field(form, 'confirmed') !== 'yes') return { error: 'Confirma que quieres revocar esta invitación.' };
  return updateBusiness('negocios/' + encodeURIComponent(id) + '/revocar', undefined, 'Invitación revocada.');
}

export async function saveSubscription(id, revision, _, form) {
  const token = await operatorToken();
  if (!token) return { error: unavailable };
  const fee = field(form, 'monthlyFeeCop');
  const expiresOn = field(form, 'expiresOn');
  if (!/^[0-9]{1,10}$/.test(fee) || !expiresOn) return { error: 'Completa la tarifa y la fecha.' };
  if (typeof id !== 'string' || !id || id === '.' || id === '..') return { error: 'Negocio inválido.' };
  const response = await platformRequest('negocios/' + encodeURIComponent(id) + '/suscripcion', {
    method: 'PUT', token, input: { monthlyFeeCop: Number(fee), expiresOn, revision },
  });
  if (response?.status === 401) redirect('/acceso');
  if (response?.status === 409) return { error: 'La suscripción cambió. Recarga antes de guardar.' };
  if (response?.status === 400) return { error: 'Revisa la tarifa mensual y la fecha de vencimiento.' };
  if (response?.status === 404) return { error: 'El negocio ya no está disponible.' };
  if (response?.status !== 204) return { error: unavailable };
  revalidatePath('/plataforma/suscripciones');
  return { success: 'Suscripción guardada.' };
}

export async function businessBrand(id, input) {
  const token = await operatorToken();
  if (!token) return { error: unavailable };
  if (typeof id !== 'string' || !id || id === '.' || id === '..') return { error: 'Negocio inválido.' };
  const response = await platformRequest('negocios/' + encodeURIComponent(id) + '/marca', {
    token, method: input ? 'PUT' : 'GET', input,
  });
  if (response?.status === 401) redirect('/acceso');
  if (response?.status === 409) return { error: 'La marca cambió. Recarga la página antes de editar.' };
  if (response?.status === 400) return { error: 'Revisa el nombre, la paleta y el formato del logo.' };
  if (!response?.ok) return { error: unavailable };
  const brand = await response.json().catch(() => null);
  if (!brand) return { error: unavailable };
  if (input) revalidatePath('/plataforma');
  return { brand };
}
