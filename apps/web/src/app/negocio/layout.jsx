import { cashierSession } from '../../features/cashier/server';
import { BusinessLayout } from '../business-layout';
import '../caja/cashier.css';

export const dynamic = 'force-dynamic';

export default async function BusinessArea({ children }) {
  const { administrator, permissions } = await cashierSession();

  return <BusinessLayout administrator={administrator} permissions={permissions}>{children}</BusinessLayout>;
}
