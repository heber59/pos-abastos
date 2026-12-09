import Link from 'next/link';
import { cashierData, cashierSession } from '../../features/cashier/server';
import { CustomerManagement, Registration } from './registration';

export default async function CustomersPage({ searchParams }) {
  const { token, administrator } = await cashierSession();
  const { after } = await searchParams;
  const query = typeof after === 'string' && after ? '?' + new URLSearchParams({ after }) : '';
  const { data, error } = await cashierData('/caja/clientes' + query, { token });

  return (
    <main className="page-content till">
      <h1>Clientes</h1>
      <div className="till-preparation">
        <Registration />
        <section className="demo-card till-panel" id="listado" aria-labelledby="customers-title">
          <h2 id="customers-title">Ver clientes</h2>
          {error && <p role="alert">{error}</p>}
          {data?.customers?.length === 0 && <p>{query ? 'No hay más clientes.' : 'Todavía no hay clientes registrados.'}</p>}
          {data?.customers?.length > 0 && (
            <ul className="till-customers" style={{ overflowWrap: 'anywhere' }}>
              {data.customers.map((customer) => {
                const { id, name, documentNumber, email, contact } = customer;
                return <li key={id}>
                  <h3>{name}</h3>
                  <p>Cédula {documentNumber}</p>
                  {email && <p>Correo {email}</p>}
                  {contact && <p>Contacto {contact}</p>}
                  {administrator && <CustomerManagement customer={customer} />}
                </li>;
              })}
            </ul>
          )}
          {(query || data?.next) && (
            <nav aria-label="Páginas de clientes">
              {query && <Link href="/clientes#listado">Primera página</Link>}
              {data?.next && <Link href={'/clientes?' + new URLSearchParams({ after: data.next }) + '#listado'}>Página siguiente</Link>}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
