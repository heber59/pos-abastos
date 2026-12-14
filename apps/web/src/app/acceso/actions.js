'use server';

import { redirect } from 'next/navigation';
import { accessRequest, readStaffSession, sessionCookie } from '../../features/access/server';
import { platformRequest, readPlatformSession } from '../../features/platform/server';
import { sellerPasswordHint, validSellerPassword } from './seller-password';
import { staffHome } from '../../features/access/seller-permissions';
import { revalidatePath } from 'next/cache';

const unavailable = 'No se pudo conectar con el servicio de acceso. Vuelve a intentarlo.';
const limited = 'Hay demasiados intentos. Espera un momento antes de intentarlo de nuevo.';
const invalidAccess = 'No pudimos iniciar sesión con esos datos.';

function readText(form, name, maxBytes) {
  const value = form.get(name);
  return typeof value === 'string' && value.length && Buffer.byteLength(value) <= maxBytes
    ? value : null;
}

export async function signIn(_state, form) {
  const platform = form.get('scope') === 'platform';
  const business = form.get('businessId') ?? '';
  if (typeof business !== 'string' || Buffer.byteLength(business) > 128) return { error: invalidAccess };
  const businessId = business.trim();
  const login = readText(form, 'login', 128);
  const password = readText(form, 'password', 1024);
  if (!login || !password) return { error: invalidAccess };
  const { token } = await sessionCookie();
  const active = await readStaffSession(token);
  if (active.kind === 'active') redirect(staffHome(active));
  if ((await readPlatformSession()).kind === 'active') redirect('/plataforma');
  const response = !platform
    ? await accessRequest('sesion', { method: 'POST', input: { businessId, login, password } })
    : await platformRequest('sesion', { method: 'POST', input: { login: login.trim(), password } });
  if (response?.status === 429) return { error: limited };
  if (response?.status === 400 || response?.status === 401) return { error: invalidAccess };
  if (!response?.ok) return { error: unavailable };
  let home = platform ? '/plataforma' : '/negocio';
  try {
    const { token, expiresAt } = await response.json();
    const session = await sessionCookie(platform ? 'platform' : 'staff');
    session.set(token, expiresAt);
    if (!platform) {
      const session = await readStaffSession(token);
      if (session.kind === 'active') home = staffHome(session);
    }
  } catch {
    return { error: unavailable };
  }
  return { home };
}

export async function signOut() {
  const session = await sessionCookie();
  if (session.token) {
    const response = await accessRequest('sesion', { method: 'DELETE', token: session.token });
    if (response?.status !== 204 && response?.status !== 401) return { error: unavailable };
  }
  session.clear();
  return { home: '/' };
}

export async function createSeller(_state, form) {
  const session = await sessionCookie();
  const principal = await readStaffSession(session.token);
  if (principal.kind === 'expired' || principal.kind === 'anonymous') {
    session.clear();
    redirect('/acceso?sesion=terminada');
  }
  if (principal.kind === 'unavailable') return { error: unavailable };
  if (principal.role !== 'administrator') return { error: 'Solo un administrador puede dar de alta vendedores.' };
  const login = readText(form, 'login', 128);
  const password = readText(form, 'password', 1024);
  if (!login) return { error: 'Revisa el nombre de usuario.' };
  if (!password || !validSellerPassword(password)) return { error: sellerPasswordHint };
  const response = await accessRequest('vendedores', { method: 'POST', token: session.token, input: { login, password } });
  if (response?.status === 401) {
    session.clear();
    redirect('/acceso?sesion=terminada');
  }
  if (response?.status === 403) return { error: 'Solo un administrador puede dar de alta vendedores.' };
  if (response?.status === 409) return { error: 'Ese nombre de usuario ya está registrado. Elige otro.' };
  if (response?.status === 400) return { error: 'Revisa el usuario y los requisitos de la contraseña.' };
  if (response?.status === 429) return { error: limited };
  if (response?.status !== 201) return { error: unavailable };
  revalidatePath('/negocio/vendedores');
  return { success: 'Vendedor creado.' };
}
