'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useActionState } from 'react';
import { signOut } from './acceso/actions';
import { operatorLogout } from './plataforma/actions';

const businessRoutes = ['/negocio', '/caja', '/clientes'];

export function NavbarAccess({ scope }) {
  const pathname = usePathname();
  const inBusiness = businessRoutes.some((path) => pathname === path || pathname.startsWith(path + '/'));
  const activeScope = inBusiness ? 'staff' : pathname === '/plataforma' ? 'platform' : scope;
  const [state, action, pending] = useActionState(async () => {
    const result = await (activeScope === 'platform' ? operatorLogout() : signOut());
    if (result?.home) window.location.replace(result.home);
    return result;
  }, null);

  if (!activeScope) {
    return ['/', '/sistema-pos', '/pos-para-fruver', '/ventas-por-kilo', '/precios'].includes(pathname)
      ? <Link className="mode-button nav-sign-in" href="/acceso">Iniciar sesión</Link> : null;
  }

  return (
    <form action={action} className="nav-sign-out" aria-busy={pending}>
      <button type="submit" className="mode-button nav-sign-out-button" disabled={pending} aria-label={pending ? "Cerrando sesión" : "Cerrar sesión"}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 17l5-5-5-5m5 5H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7" />
        </svg>
        {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
      {state?.error && <p className="nav-access-error" role="alert">{state.error}</p>}
    </form>
  );
}
