import 'server-only';

import { notFound, redirect } from 'next/navigation';
import { operationalRequest, readStaffSession, sessionCookie } from '../access/server';

export async function cashierSession(administrator = false) {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  const { token } = await sessionCookie();
  const session = await readStaffSession(token);
  if (session.kind !== 'active') redirect('/acceso');
  if (administrator && session.role !== 'administrator') notFound();
  return { token, administrator: session.role === 'administrator' };
}

export async function cashierData(path, options) {
  const response = await operationalRequest(path, options);
  if (response?.status === 401) redirect('/acceso?sesion=terminada');
  if (!response?.ok) {
    const status = response?.status;
    const body = status >= 400 && status < 500 ? await response.json().catch(() => null) : null;
    return {
      error: typeof body?.message === 'string' ? body.message : 'La caja no respondió. Vuelve a intentarlo.',
      ambiguous: !status || status >= 500,
      status,
    };
  }
  if (response.status === 204) return { data: true };
  const data = await response.json().catch(() => null);
  return data === null ? { error: 'La caja no respondió. Vuelve a intentarlo.', ambiguous: true } : { data };
}
