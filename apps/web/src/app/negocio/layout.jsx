import { redirect } from 'next/navigation';
import { cashierSession } from '../../features/cashier/server';
import { BusinessLayout } from '../business-layout';
import '../caja/cashier.css';

export const dynamic = 'force-dynamic';

export default async function BusinessArea({ children }) {
  const { administrator, home } = await cashierSession();
  if (!administrator) redirect(home);
  return <BusinessLayout administrator>{children}</BusinessLayout>;
}
