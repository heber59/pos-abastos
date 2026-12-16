import { sessionCookie } from '../features/access/server';
import { cashierData } from '../features/cashier/server';
import { BusinessNavigation } from './business-navigation';
import { ProfileLink } from './acceso/business-switcher';
import './acceso/profile.css';

export async function BusinessLayout({ children, administrator, permissions }) {
  const transfers = administrator && (await cashierData('/caja/traslados/disponible',
    { token: (await sessionCookie()).token })).data?.enabled;
  return (
    <div className="business-shell">
      <BusinessNavigation transfers={transfers} administrator={administrator} permissions={permissions}>
        <ProfileLink />
      </BusinessNavigation>
      <div className="business-content">{children}</div>
    </div>
  );
}
