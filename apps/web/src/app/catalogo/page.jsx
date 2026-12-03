import Link from 'next/link';
import { notFound } from 'next/navigation';
import { catalogRequest, isCatalogDemoEnabled } from '../../features/catalog-demo/api';
import CatalogEditor from './catalog-editor';

export const dynamic = 'force-dynamic';

export default async function CatalogPage() {
  if (!isCatalogDemoEnabled()) notFound();

  let products;
  try {
    products = await catalogRequest('');
    if (!Array.isArray(products)) throw new Error('Catálogo desconocido.');
  } catch {
    return (
      <main className="page-content">
        <Link href="/">Volver al inicio</Link>
        <h1>Catálogo de productos</h1>
        <p className="demo-notice" role="status">Inicia la API local en modo demo y recarga esta página.</p>
      </main>
    );
  }

  return (
    <main className="page-content">
      <Link href="/">Volver al inicio</Link>
      <h1>Catálogo de productos</h1>
      <p>Datos de demostración en memoria. Se reinician al cerrar la API.</p>
      <CatalogEditor initialProducts={products} />
    </main>
  );
}
