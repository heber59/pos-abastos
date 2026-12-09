import { BusinessNavigation } from './business-navigation';

export function BusinessLayout({ children, administrator }) {
  return (
    <div className="business-shell">
      <BusinessNavigation administrator={administrator} />
      <div className="business-content">{children}</div>
    </div>
  );
}
