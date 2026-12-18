import { DirectoryPages, pageNumber } from '../../../features/cashier/directory-pages';
import { redirect } from 'next/navigation';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import '../../acceso/access.css';
import { CreateSeller, SellerControl } from './seller-control';

export default async function SellersPage({ searchParams }) {
  const { token, permissions } = await cashierSession(false, 'profiles');
  const page = pageNumber((await searchParams).pagina);
  const { data, error } = await cashierData('/acceso/vendedores?pagina=' + page, { token });
  if (data && page > 1 && !data.pages) redirect('/negocio/vendedores');

  return (
    <main className="page-content">
      <h1>Perfiles</h1>
      <div className="business-actions"><CreateSeller allowed={permissions} /></div>
      <section className="demo-card">
        <h2>Perfiles activos</h2>
        {error && <p className="catalog-error" role="alert">{error}</p>}
        {!error && !data?.sellers.length && <p>No hay perfiles activos en esta página.</p>}
        {data?.sellers.map((seller) => <SellerControl allowed={permissions} key={seller.staffId} seller={seller} />)}
        <DirectoryPages label="perfiles" page={page} pages={data?.pages} />
      </section>
    </main>
  );
}
