import { cashierSession } from '../../../features/cashier/server';
import { BusinessSwitcher } from '../../acceso/business-switcher';

export const metadata = { title: 'Perfil · AlPos Sistem' };

export default async function ProfilePage() {
  const { administrator } = await cashierSession();
  return <main className="page-content till">
    <h1>Perfil</h1>
    <BusinessSwitcher administrator={administrator} />
  </main>;
}
