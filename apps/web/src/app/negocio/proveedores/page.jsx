import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { SupplierForm } from './supplier-form';

async function register(_, form) {
  'use server';
  const { token } = await cashierSession(true);
  const input = Object.fromEntries(['name', 'documentNumber', 'email', 'contact']
    .map(field => [field, String(form.get(field) ?? '').trim()]));
  const result = await cashierData('/prestamos/proveedores', { token, method: 'POST', input });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio/proveedores');
  revalidatePath('/negocio/inventario');
  return { success: 'Proveedor registrado.' };
}

export default async function SuppliersPage({ searchParams }) {
  const { token } = await cashierSession(true);
  const { data = [], error } = await cashierData('/prestamos/proveedores', { token });
  const current = Number((await searchParams).pagina);
  const pages = Math.ceil(data.length / 5);
  const page = Number.isSafeInteger(current) && current > 0 && current <= pages ? current : 1;
  return (
    <main className="page-content till">
      <div className="till-title"><h1>Proveedores</h1><Link href="/negocio/inventario">Registrar compra</Link></div>
      <div className="till-preparation">
        <section className="demo-card">
          <h2>Nuevo proveedor</h2>
          <SupplierForm action={register} />
        </section>
        <section className="demo-card">
          <h2>Directorio</h2>
          {error ? <p role="alert">{error}</p> : !data.length && <p>Aún no tienes proveedores.</p>}
          {data.slice((page - 1) * 5, page * 5).map(s => (
            <details key={s.id}>
              <summary><strong>{s.name}</strong> · {s.documentNumber}</summary>
              <p>Correo {s.email}</p>
              {s.contact && <p>Contacto {s.contact}</p>}
            </details>
          ))}
          {pages > 1 && <nav aria-label="Páginas de proveedores">
            {page > 1 && <Link href={'?pagina=' + (page - 1)}>Anterior</Link>}
            <span>{page} de {pages}</span>
            {page < pages && <Link href={'?pagina=' + (page + 1)}>Siguiente</Link>}
          </nav>}
        </section>
      </div>
    </main>
  );
}
