import { BusinessSwitcher } from '../../acceso/business-switcher';

export const metadata = { title: 'Perfil · AlPos Sistem' };

export default function ProfilePage() {
  return <main className="page-content till">
    <h1>Perfil</h1>
    <BusinessSwitcher />
  </main>;
}
