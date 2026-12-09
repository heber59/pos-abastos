import { redirect } from 'next/navigation';

export default async function SalesHistoryRedirect({ searchParams }) {
  const { after } = await searchParams;
  const query = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  redirect('/negocio/logs' + query);
}
