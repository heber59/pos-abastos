'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { sessionCookie } from '../../features/access/server';
import { platformRequest, readPlatformSession } from '../../features/platform/server';

const unavailable = 'El servicio de plataforma no está disponible. Vuelve a intentarlo.';
const limited = 'Hay demasiados intentos. Espera un momento y vuelve a intentarlo.';

function field(form, name, trim = true) {
  const value = form.get(name);
  return typeof value === 'string' ? trim ? value.trim() : value : '';
}

export async function operatorLogin(_, form) {
  const login = field(form, 'login');
  const password = field(form, 'password', false);
  if (!login || !password) return { error: 'Escribe el usuario y la contraseña.' };
  const response = await platformRequest('sesion', { method: 'POST', input: { login, password } });
  if (response?.status === 429) return { error: limited };
  if (response?.status === 400 || response?.status === 401) {
    return { error: 'El usuario o la contraseña no coinciden.' };
  }
  if (!response?.ok) return { error: unavailable };
  try {
    const { token, expiresAt } = await response.json();
    const cookie = await sessionCookie('platform');
    cookie.set(token, expiresAt);
  } catch {
    return { error: unavailable };
  }
  redirect('/plataforma');
}

export async function operatorLogout() {
  const cookie = await sessionCookie('platform');
  if (cookie.token) {
    const response = await platformRequest('sesion', { method: 'DELETE', token: cookie.token });
    if (response?.status !== 204 && response?.status !== 401) return { error: unavailable };
  }
  cookie.clear();
  redirect('/plataforma/login');
}

async function operatorToken() {
  const { kind, cookie } = await readPlatformSession();
  if (kind === 'anonymous') redirect('/plataforma/login');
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
  if (response?.status === 401) redirect('/plataforma/login');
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
