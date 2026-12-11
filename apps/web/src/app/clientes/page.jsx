import Link from 'next/link';
import { cashierData, cashierSession } from '../../features/cashier/server';
import { CustomerDirectory } from './registration';

export default async function CustomersPage({ searchParams }) {
  const { token, administrator } = await cashierSession();
  const { after } = await searchParams;
  const query = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  const { data, error } = await cashierData('/caja/clientes' + query, { token });

  return (
    <main className="page-content till">
      <h1>Clientes</h1>
      <CustomerDirectory key={query} customers={data?.customers ?? []} administrator={administrator} error={error}
        emptyMessage={query ? 'No hay más clientes.' : 'Todavía no hay clientes registrados.'}>
          {(query || data?.next) && (
            <nav aria-label="Páginas de clientes">
              {query && <Link href="/clientes#listado">Primera página</Link>}
              {data?.next && <Link href={'/clientes?' + new URLSearchParams({ after: data.next }) + '#listado'}>Página siguiente</Link>}
            </nav>
          )}
      </CustomerDirectory>
    </main>
  );
}
