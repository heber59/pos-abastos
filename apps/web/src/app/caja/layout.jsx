import './cashier.css';
import { BusinessLayout } from '../business-layout';
import { cashierSession } from '../../features/cashier/server';

export const dynamic = 'force-dynamic';

export default async function CashierLayout({ children }) {
  const { administrator } = await cashierSession();
  return <BusinessLayout administrator={administrator}>{children}</BusinessLayout>;
}
