import { accessRequest, readStaffSession, sessionCookie } from '../../features/access/server';
import { staffHome } from '../../features/access/seller-permissions';
import { BusinessSelection } from './business-selection';
import { cache } from 'react';
import Link from 'next/link';
import { Profile } from './profile';

async function switchBusiness(fromBusinessId, businessId) {
  'use server';

  const cookie = await sessionCookie();
  if (!cookie.token) return { home: '/acceso?sesion=terminada' };
  const failure = { error: 'No se pudo confirmar el cambio. Recarga antes de continuar.' };
  if (![fromBusinessId, businessId].every(id => typeof id === 'string' && id && Buffer.byteLength(id) <= 128)
    || businessId === fromBusinessId) return failure;
  const result = await accessRequest('negocios', {
    method: 'POST', token: cookie.token, input: { businessId, fromBusinessId },
  });
  if (result?.status === 401) return { home: '/acceso?sesion=terminada' };
  if (!result?.ok) return failure;
  try {
    const { token, expiresAt } = await result.json();
    cookie.set(token, expiresAt);
    const session = await readStaffSession(token);
    return { home: session.kind === 'active' ? staffHome(session) : '/acceso' };
  } catch {
    return failure;
  }
}

const getProfile = cache(async token => {
  const response = await accessRequest('perfil', { token });
  return response?.ok ? response.json().catch(() => null) : null;
});

export async function ProfileLink() {
  const { token } = await sessionCookie();
  const { name = 'Perfil', photo } = await getProfile(token) ?? {};
  return <Link href="/caja/perfil" className="profile-link" aria-label={'Perfil de ' + name}>
    <span aria-hidden="true">{photo ? <img src={photo} alt="" /> : name.slice(0,1).toUpperCase()}</span><strong>{name}</strong>
  </Link>;
}

export async function BusinessSwitcher({ administrator }) {
  const { token } = await sessionCookie();
  const [result, profile] = await Promise.all([accessRequest('negocios', { token }), getProfile(token)]);
  const data = result?.ok ? await result.json().catch(() => null) : null;
  if (!Array.isArray(data?.businesses) || !data.businesses.includes(data.businessId)
    || !data.businesses.every(id => typeof id === 'string')) {
    return <span role="status">No se pudieron consultar los negocios. Recarga la página.</span>;
  }
  return <Profile data={profile ?? { name: 'Usuario', business: data.businessId }}>
    {data.businesses.length > 1 && <BusinessSelection current={data.businessId}
      businesses={data.businesses} switchAction={switchBusiness} />}
    {administrator && data.businesses.length > 1 &&
      <Link href="/negocio/traslados">Configurar bodega y tienda</Link>}
  </Profile>;
}
