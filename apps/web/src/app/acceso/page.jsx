import { notFound, redirect } from 'next/navigation';
import { readStaffSession, sessionCookie } from '../../features/access/server';
import { readPlatformSession } from '../../features/platform/server';
import { AccessForm } from './forms';
import { staffHome } from '../../features/access/seller-permissions';
import './access.css';

export const dynamic = 'force-dynamic';

export default async function AccessPage({ searchParams }) {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  const { token } = await sessionCookie();
  const session = await readStaffSession(token);
  const params = await searchParams;
  if (session.kind !== 'active' && (await readPlatformSession()).kind === 'active') {
    redirect('/plataforma');
  }
  if (session.kind === 'active') {
    const home = staffHome(session);
    if (home !== '/acceso') redirect(home);
    return <main className="page-content"><h1>Acceso sin permisos operativos</h1>
      <p>Pídele al administrador que habilite las opciones que necesitas.</p></main>;
  }
  const expired = session.kind === 'expired' || params.sesion === 'terminada';
  const platform = params.operador === '1';
  return (
    <main className="page-content access-page">
      <section className="welcome-card" aria-labelledby="login-title">
        <h1 id="login-title">{platform ? 'Acceso de operador' : 'Iniciar sesión'}</h1>
        {session.kind === 'unavailable' ? (
          <p role="status">El servicio de acceso no está disponible. Recarga para volver a intentar.</p>
        ) : (
          <>
            {expired && <p role="status">Tu sesión terminó. Vuelve a ingresar.</p>}
            <AccessForm key={platform ? 'platform' : 'staff'} isLogin platform={platform} />
            <p><a href={platform ? '/acceso' : '/acceso?operador=1'}>
              {platform ? 'Ingresar a mi negocio' : 'Acceso de operador de plataforma'}
            </a></p>
          </>
        )}
      </section>
    </main>
  );
}
