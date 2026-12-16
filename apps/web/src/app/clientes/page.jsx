import { DirectoryPages, pageNumber } from '../../features/cashier/directory-pages';
import { redirect } from 'next/navigation';
import { cashierData, cashierSession } from '../../features/cashier/server';
import { CustomerDirectory } from './registration';

export default async function CustomersPage({ searchParams }) {
  const { token, administrator } = await cashierSession();
  const page = pageNumber((await searchParams).pagina);
  const { data, error } = await cashierData('/caja/clientes?pagina=' + page, { token });
  if (data && page > 1 && !data.pages) redirect('/clientes');

  return (
    <main className="page-content till">
      <h1>Clientes</h1>
      <CustomerDirectory key={page} customers={data?.customers ?? []} administrator={administrator} error={error}
        emptyMessage="Todavía no hay clientes registrados.">
        <DirectoryPages label="clientes" page={page} pages={data?.pages} />
      </CustomerDirectory>
    </main>
  );
}
