import { BusinessNavigation } from './business-navigation';
import { ProfileLink } from './acceso/business-switcher';
import './acceso/profile.css';

export function BusinessLayout({ children, administrator, permissions }) {
  return (
    <div className="business-shell">
      <BusinessNavigation administrator={administrator} permissions={permissions}>
        <ProfileLink />
      </BusinessNavigation>
      <div className="business-content">{children}</div>
    </div>
  );
}
