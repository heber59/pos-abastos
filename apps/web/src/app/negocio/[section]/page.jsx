import { revalidatePath } from 'next/cache';
import { ProductRemoval } from './product-removal';
import styles from './product-menu.module.css';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { allProducts, cashierData, cashierSession } from '../../../features/cashier/server';
import { Preparation } from '../../caja/preparacion/preparation';

async function changeVisibility(_, form) {
  'use server';
  const { token } = await cashierSession(false, 'products');
  const id = encodeURIComponent(String(form.get('id')));
  const revision = Number(form.get('revision'));
  const operation = form.get('operation');
  const message = new Map([
    ['restaurar', 'Producto restaurado.'], ['eliminar', 'Producto eliminado. Puedes restaurarlo desde Eliminados.'],
    ['suspender', 'Venta suspendida. El stock sigue en inventario.'], ['reactivar', 'Producto disponible en Ventas.'],
  ]).get(operation);
  if (!message) return { error: 'Elige una acción válida.' };
  const remove = operation === 'eliminar';
  const path = '/catalogo/productos/' + id + (remove ? '' : '/' + operation);
  const result = await cashierData(path, {
    token, method: remove ? 'DELETE' : 'POST', input: { revision },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio', 'layout');
  revalidatePath('/caja', 'layout');
  return { success: message };
}

const titles = new Map([
  ['productos', 'Productos'],
  ['inventario', 'Inventario'],
  ['pagos', 'Medios de pago'],
]);

const options = new Map([
  ['crear', ['Crear producto', 'Nombre, código y fotografía']],
  ['presentacion', ['Crear presentación', 'Empaques y cantidades']],
  ['temporada', ['Temporada', 'Suspender o reactivar productos']],
  ['eliminar', ['Eliminar o restaurar', 'Gestionar productos']],
]);

export default async function BusinessSection({ params, searchParams }) {
  const { section } = await params;
  const title = titles.get(section);
  if (!title) notFound();
  const { token } = await cashierSession(false, { productos: 'products', pagos: 'payments', inventario: 'inventory' }[section]);
  const choice = (await searchParams)?.opcion;
  const option = section === 'productos' ? (options.has(choice) ? choice : 'crear') : null;
  const manage = option === 'temporada' || option === 'eliminar';
  const payments = section === 'pagos';
  const suppliers = section === 'inventario' ? await cashierData('/prestamos/proveedores', { token }) : null;
  const result = section === 'productos' && !manage ? await allProducts(token)
    : await cashierData(manage ? '/catalogo/productos' : payments ? '/caja/medios-pago' : '/caja/productos', { token });

  return (
    <main className="page-content till">
      <div className="till-title">
        <h1>{title}</h1>
        {section === 'inventario' && <Link href="/negocio#stock">Consultar existencias <span aria-hidden="true">→</span></Link>}
      </div>
      {option && <nav className={styles.options} aria-label="Acciones de productos">
        {[...options].map(([key, [label, detail]]) =>
          <Link key={key} href={'/negocio/productos?opcion=' + key} aria-current={option === key ? 'page' : undefined}>
            <strong>{label}</strong><small>{detail}</small>
          </Link>)}
      </nav>}
      {result.error ? <p className="catalog-error" role="alert">{result.error}</p> : manage
        ? <ProductRemoval key={option} seasonal={option === 'temporada'} products={result.data} action={changeVisibility} />
        : (
        <Preparation section={section} option={option} products={payments ? [] : result.data} suppliers={suppliers?.data}
          paymentOptions={payments ? result.data : undefined} />
      )}
    </main>
  );
}
