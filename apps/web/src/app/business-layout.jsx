import { sessionCookie } from '../features/access/server';
import { cashierBrand, cashierData } from '../features/cashier/server';
import { BusinessNavigation } from './business-navigation';
import { ProfileLink } from './acceso/business-switcher';
import './acceso/profile.css';

export async function BusinessLayout({ children, administrator, permissions }) {
  const { token } = await sessionCookie();
  const [brand, transfers] = await Promise.all([
    cashierBrand(token),
    (administrator || permissions?.includes('transfers')) && cashierData('/caja/traslados/disponible', { token }),
  ]);
  return (
    <div className="business-shell" data-palette={brand?.palette}>
      <BusinessNavigation brand={brand} transfers={transfers?.data?.enabled} administrator={administrator} permissions={permissions}>
        <ProfileLink />
      </BusinessNavigation>
      <div className="business-content">{children}</div>
    </div>
  );
}
