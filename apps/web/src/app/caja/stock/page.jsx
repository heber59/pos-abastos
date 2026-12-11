import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { saleDateTime } from '../values';
import { AddStock, CorrectStock } from './forms';

function cursor(value) {
  return typeof value === 'string' && value ? value : '';
}

function href(products, entries) {
  const query = new URLSearchParams();
  if (products) query.set('productosDesde', products);
  if (entries) query.set('entradasDesde', entries);
  return '/caja/stock' + (query.size ? '?' + query : '');
}

export default async function StockPage({ searchParams }) {
  const { token } = await cashierSession(false, 'stock');
  const params = await searchParams;
  const productsAfter = cursor(params.productosDesde);
  const entriesAfter = cursor(params.entradasDesde);
  const query = (after) => after ? '?' + new URLSearchParams({ after }) : '';
  const [catalog, movements] = await Promise.all([
    cashierData('/caja/productos' + query(productsAfter), { token }),
    cashierData('/caja/entradas-stock' + query(entriesAfter), { token }),
  ]);
  const products = catalog.data ?? [];
  const eligible = products.filter(({ formats }) => formats.some(({ kind, purchaseEnabled }) => kind === 'fixed' && purchaseEnabled));
  return (
    <main className="page-content till">
      <h1>Stock</h1>
      <div className="till-preparation">
        <section className="demo-card">
          <h2>Agregar stock</h2>
          {catalog.error ? <p role="alert">{catalog.error}</p>
            : eligible.length ? <AddStock key={productsAfter} products={eligible} />
              : <p>No hay productos con formatos de entrada en esta página.</p>}
          <nav aria-label="Páginas de productos">
            {productsAfter && <Link href={href('', entriesAfter)}>Primeros productos</Link>}
            {products.length === 100 && <Link href={href(products.at(-1).id, entriesAfter)}>Más productos</Link>}
          </nav>
        </section>
        <section className="demo-card">
          <h2>Mis entradas</h2>
          {movements.error ? <p role="alert">{movements.error}</p>
            : !movements.data.entries.length ? <p>No hay entradas en esta página.</p>
              : (
                <ul className="sale-list">
                  {movements.data.entries.map((entry) => (
                    <li key={entry.entryId}>
                      <div>
                        <strong>{entry.productName}</strong>
                        <div>{entry.quantity.replace('.', ',')} × {entry.formatName}</div>
                        <time dateTime={entry.registeredAt}>{saleDateTime(entry.registeredAt)}</time>
                      </div>
                      <CorrectStock entry={entry} />
                    </li>
                  ))}
                </ul>
              )}
          <nav aria-label="Páginas de entradas">
            {entriesAfter && <Link href={href(productsAfter, '')}>Primeras entradas</Link>}
            {movements.data?.next && <Link href={href(productsAfter, movements.data.next)}>Más entradas</Link>}
          </nav>
        </section>
      </div>
    </main>
  );
}
