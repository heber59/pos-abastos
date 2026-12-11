import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import '../../acceso/access.css';
import { CreateSeller, SellerControl } from './seller-control';

export default async function SellersPage({ searchParams }) {
  const { token } = await cashierSession(true);
  const { after } = await searchParams;
  const query = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  const { data, error } = await cashierData('/acceso/vendedores' + query, { token });

  return (
    <main className="page-content">
      <h1>Vendedores</h1>
      <div className="business-actions"><CreateSeller /></div>
      <section className="demo-card">
        <h2>Vendedores activos</h2>
        {error && <p className="catalog-error" role="alert">{error}</p>}
        {!error && !data?.sellers.length && <p>No hay vendedores activos en esta página.</p>}
        {data?.sellers.map((seller) => <SellerControl key={seller.staffId} seller={seller} />)}
        {(query || data?.next) && (
          <nav className="business-actions" aria-label="Páginas de vendedores">
            {query && <Link href="/negocio/vendedores">Primera página</Link>}
            {data?.next && <Link href={'/negocio/vendedores?' + new URLSearchParams({ after: data.next })}>
              Siguiente página
            </Link>}
          </nav>
        )}
      </section>
    </main>
  );
}
