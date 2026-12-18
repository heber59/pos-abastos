import 'server-only';

import { cookies, headers } from 'next/headers';
import { sellerAreas, legacyAreas } from './seller-permissions';

const tokenFormat = /^[A-Za-z0-9_-]{43}$/;

export async function sessionCookie(scope = 'staff') {
  const requestHeaders = await headers();
  const dev = process.env.POS_OPERATIONAL_DEV_ORIGIN;
  const origin = requestHeaders.get('origin');
  const isLocalHttp = Boolean(dev && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(dev)
    && requestHeaders.get('host') === new URL(dev).host && (!origin || origin === dev));
  const platform = scope === 'platform';
  const format = platform ? /^pl_[A-Za-z0-9_-]{43}$/ : tokenFormat;
  const suffix = platform ? 'platform-session' : 'session';
  const name = (isLocalHttp ? 'pos-dev-' : '__Host-pos-') + suffix;
  const jar = await cookies();
  const options = { httpOnly: true, secure: !isLocalHttp, sameSite: 'lax', path: '/' };
  const value = jar.get(name)?.value;
  return {
    token: value && format.test(value) ? value : null,
    set(token, expiresAt) {
      const expires = new Date(expiresAt);
      if (typeof token !== 'string' || !format.test(token) || typeof expiresAt !== 'string' || !(expires > new Date())) {
        throw new Error('La API devolvió una sesión inválida.');
      }
      jar.set(name, token, { ...options, expires });
    },
    clear() {
      jar.set(name, '', { ...options, maxAge: 0 });
    },
  };
}

export function accessRequest(path, options) {
  return operationalRequest('/acceso/' + path, options);
}

export async function operationalRequest(path, { method = 'GET', token, input, timeout = 5000 } = {}) {
  try {
    const base = new URL(process.env.POS_OPERATIONAL_API_URL);
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) return null;
    return await fetch(new URL(path, base), {
      method,
      headers: {
        ...(token && { authorization: 'Bearer ' + token }),
        ...(input && { 'content-type': 'application/json' }),
      },
      body: input && JSON.stringify(input),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    return null;
  }
}

export async function readStaffSession(token) {
  if (!token) return { kind: 'anonymous' };
  const response = await accessRequest('sesion', { token });
  if (response?.status === 401) return { kind: 'expired' };
  if (!response?.ok) return { kind: 'unavailable' };
  const principal = await response.json().catch(() => null);
  if (principal?.role !== 'administrator' && principal?.role !== 'seller') {
    return { kind: 'unavailable' };
  }
  const permissions = principal.role === 'administrator'
    ? sellerAreas.map(({ id }) => id)
    : principal.permissions === undefined ? legacyAreas : Array.isArray(principal.permissions)
      ? sellerAreas.map(({ id }) => id).filter((id) => principal.permissions.includes(id))
      : [];
  return { kind: 'active', role: principal.role, permissions };
}
