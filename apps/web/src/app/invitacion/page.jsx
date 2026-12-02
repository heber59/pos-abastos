import Link from 'next/link';
import { notFound } from 'next/navigation';
import { InvitationForm } from './form';
import '../plataforma/platform.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invitación · POS Abastos', referrer: 'no-referrer' };

export default function InvitationPage() {
  if (!process.env.POS_OPERATIONAL_API_URL) notFound();
  return (
    <main className="page-content platform platform-narrow">
      <Link href="/acceso">Ir al acceso del negocio</Link>
      <section className="welcome-card">
        <h1>Invitación de administrador</h1>
        <InvitationForm />
      </section>
    </main>
  );
}
