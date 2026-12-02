import 'server-only';

import { operationalRequest, sessionCookie } from '../access/server';

export function platformRequest(path, options) {
  return operationalRequest('/plataforma/' + path, options);
}

export async function readPlatformSession() {
  const cookie = await sessionCookie('platform');
  if (!cookie.token) return { kind: 'anonymous', cookie };
  const response = await platformRequest('sesion', { token: cookie.token });
  if (response?.status === 401) return { kind: 'anonymous', cookie };
  const payload = response?.ok ? await response.json().catch(() => null) : null;
  return { kind: payload?.scope === 'platform' ? 'active' : 'unavailable', cookie };
}
