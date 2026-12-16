import { revalidatePath } from 'next/cache';
import { ProductRemoval } from './product-removal';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { Preparation } from '../../caja/preparacion/preparation';

async function changeVisibility(_, form) {
  'use server';
  const { token } = await cashierSession(true);
  const id = encodeURIComponent(String(form.get('id')));
  const revision = Number(form.get('revision'));
  const restore = form.get('operation') === 'restore';
  const path = '/catalogo/productos/' + id + (restore ? '/restaurar' : '');
  const result = await cashierData(path, {
    token, method: restore ? 'POST' : 'DELETE', input: { revision },
  });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio', 'layout');
  revalidatePath('/caja', 'layout');
  return { success: restore ? 'Producto restaurado.' : 'Producto eliminado. Puedes restaurarlo desde Eliminados.' };
}

const titles = new Map([
  ['productos', 'Productos'],
  ['inventario', 'Inventario'],
  ['pagos', 'Medios de pago'],
]);

export default async function BusinessSection({ params }) {
  const { section } = await params;
  const title = titles.get(section);
  if (!title) notFound();
  const { token } = await cashierSession(true);
  const directory = section === 'productos' ? await cashierData('/catalogo/productos', { token }) : null;
  const payments = section === 'pagos';
  const suppliers = section === 'inventario' ? await cashierData('/prestamos/proveedores', { token }) : null;
  const result = await cashierData(payments ? '/caja/medios-pago' : '/caja/productos', { token });

  return (
    <main className="page-content till">
      <div className="till-title">
        <h1>{title}</h1>
        {directory && <a href="#eliminar-producto">Eliminar o restaurar producto ↓</a>}
        {section === 'inventario' && <Link href="/negocio#stock">Consultar existencias <span aria-hidden="true">→</span></Link>}
      </div>
      {result.error ? <p className="catalog-error" role="alert">{result.error}</p> : (
        <Preparation section={section} products={payments ? [] : result.data} suppliers={suppliers?.data}
          paymentOptions={payments ? result.data : undefined} />
      )}
      {directory && (directory.error
        ? <p role="alert">{directory.error}</p>
        : <ProductRemoval products={directory.data} action={changeVisibility} />)}
    </main>
  );
}
