import { redirect } from 'next/navigation';

export default function SalesHistoryRedirect() {
  redirect('/negocio/logs?tipo=venta');
}
