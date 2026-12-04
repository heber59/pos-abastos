import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { readStaffSession, sessionCookie } from '../../features/access/server';
import { readPlatformSession } from '../../features/platform/server';
import { AccessForm, SignOutForm } from './forms';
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
  const expired = session.kind === 'expired' || params.sesion === 'terminada';
  return (
    <main className="page-content access-page">
      {session.kind === 'active' ? (
        <>
          <section className="welcome-card" aria-labelledby="session-title">
            <h1 id="session-title">Sesión activa</h1>
            <p>{session.role === 'administrator' ? 'Administrador' : 'Vendedor'}</p>
            <Link href="/caja">Abrir caja</Link>
            <SignOutForm />
          </section>
          {session.role === 'administrator' && (
            <section className="demo-card" aria-labelledby="seller-title">
              <h2 id="seller-title">Alta de vendedor</h2>
              <AccessForm />
            </section>
          )}
        </>
      ) : (
        <section className="welcome-card" aria-labelledby="login-title">
          <h1 id="login-title">Iniciar sesión</h1>
          {session.kind === 'unavailable' ? (
            <p role="status">El servicio de acceso no está disponible. Recarga para volver a intentar.</p>
          ) : (
            <>
              {expired && <p role="status">Tu sesión terminó. Vuelve a ingresar.</p>}
              {!expired && params.salida === '1' && <p role="status">Cerraste sesión.</p>}
              <AccessForm isLogin />
            </>
          )}
        </section>
      )}
    </main>
  );
}
