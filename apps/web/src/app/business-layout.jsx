import { BusinessNavigation } from './business-navigation';

export function BusinessLayout({ children, administrator, permissions }) {
  return (
    <div className="business-shell">
      <BusinessNavigation administrator={administrator} permissions={permissions} />
      <div className="business-content">{children}</div>
    </div>
  );
}
