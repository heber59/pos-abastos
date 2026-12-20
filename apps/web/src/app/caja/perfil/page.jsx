import { cashierSession } from '../../../features/cashier/server';
import { BusinessSwitcher } from '../../acceso/business-switcher';
import Link from 'next/link';

export const metadata = { title: 'Perfil · AlPos Sistem' };

export default async function ProfilePage() {
  const { administrator } = await cashierSession();
  return <main className="page-content till">
    <h1>Perfil</h1>
    <p><Link className="mode-button action-link" href="/caja/perfil/impresora">Probar impresora</Link></p>
    <BusinessSwitcher administrator={administrator} />
  </main>;
}
