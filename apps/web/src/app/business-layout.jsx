import { BusinessNavigation } from './business-navigation';
import { BusinessSwitcher } from './acceso/business-switcher';
import { WorkspaceControls } from './acceso/profile';
import './acceso/profile.css';

export function BusinessLayout({ children, administrator, permissions }) {
  return (
    <div className="business-shell">
      <BusinessNavigation administrator={administrator} permissions={permissions}>
        <BusinessSwitcher />
      </BusinessNavigation>
      <div className="business-content"><WorkspaceControls />{children}</div>
    </div>
  );
}
