import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { readPlatformSession } from '../../../features/platform/server';
import { OperatorLoginForm } from '../forms';

export default async function OperatorLoginPage() {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  const { kind } = await readPlatformSession();
  if (kind === 'active') redirect('/plataforma');
  return (
    <main className="page-content platform platform-narrow">
      <Link href="/acceso">Volver al acceso del negocio</Link>
      <section className="welcome-card">
        <h1>Acceso de operador</h1>
        {kind === 'unavailable'
          ? <p role="status">El servicio de plataforma no está disponible. Recarga para volver a intentar.</p>
          : <OperatorLoginForm />}
      </section>
    </main>
  );
}
