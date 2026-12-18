import { DirectoryPages, pageNumber } from '../../../features/cashier/directory-pages';
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { SupplierForm } from './supplier-form';

async function register(_, form) {
  'use server';
  const { token } = await cashierSession(false, 'suppliers');
  const input = Object.fromEntries(['name', 'documentNumber', 'email', 'contact']
    .map(field => [field, String(form.get(field) ?? '').trim()]));
  const result = await cashierData('/prestamos/proveedores', { token, method: 'POST', input });
  if (result.error) return { error: result.error };
  revalidatePath('/negocio/proveedores');
  revalidatePath('/negocio/inventario');
  return { success: 'Proveedor registrado.' };
}

export default async function SuppliersPage({ searchParams }) {
  const { token } = await cashierSession(false, 'suppliers');
  const { data = [], error } = await cashierData('/prestamos/proveedores', { token });
  const current = pageNumber((await searchParams).pagina);
  const pages = Math.ceil(data.length / 5);
  const page = current <= pages ? current : 1;
  return (
    <main className="page-content till supplier-directory">
      <div className="till-title">
        <h1>Proveedores</h1>
        <Link href="/negocio/inventario">Registrar compra <span aria-hidden="true">→</span></Link>
      </div>
      <div className="business-actions">
        <details>
          <summary className="mode-button">Crear proveedor</summary>
          <SupplierForm action={register} />
        </details>
      </div>
        <section className="demo-card">
          <h2>Proveedores</h2>
          {error ? <p role="alert">{error}</p> : !data.length && <p>Aún no tienes proveedores.</p>}
          {data.slice((page - 1) * 5, page * 5).map(s => (
            <details key={s.id}>
              <summary><strong>{s.name}</strong> · {s.documentNumber}</summary>
              <p>Correo {s.email}</p>
              {s.contact && <p>Contacto {s.contact}</p>}
            </details>
          ))}
          <DirectoryPages label="proveedores" page={page} pages={pages} />
        </section>
    </main>
  );
}
