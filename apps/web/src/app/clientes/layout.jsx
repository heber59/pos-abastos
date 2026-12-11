import '../caja/cashier.css';
import { BusinessLayout } from '../business-layout';
import { cashierSession } from '../../features/cashier/server';

export const dynamic = 'force-dynamic';

export default async function CustomersLayout({ children }) {
  const { administrator, permissions } = await cashierSession(false, 'customers');
  return <BusinessLayout administrator={administrator} permissions={permissions}>{children}</BusinessLayout>;
}
