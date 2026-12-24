import 'server-only';

import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { operationalRequest, readStaffSession, sessionCookie } from '../access/server';
import { staffHome } from '../access/seller-permissions';

export const cashierBrand = cache(async token => (await cashierData('/caja/marca', { token })).data);

export async function cashierSession(administrator = false, area) {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  const { token } = await sessionCookie();
  const session = await readStaffSession(token);
  if (session.kind !== 'active') redirect('/acceso');
  if (administrator && session.role !== 'administrator') notFound();
  if (area && ![area].flat().some(id => session.permissions.includes(id))) redirect(staffHome(session));
  return { token, administrator: session.role === 'administrator', permissions: session.permissions, home: staffHome(session) };
}

export async function allProducts(token, selling = false) {
  const data = [];
  const params = new URLSearchParams();
  if (selling) params.set('venta', '1');
  while (true) {
    const page = await cashierData('/caja/productos' + (params.size ? '?' + params : ''), { token });
    if (page.error) return page;
    data.push(...page.data);
    if (page.data.length < 100) return { data };
    params.set('after', data.at(-1).id);
  }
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
