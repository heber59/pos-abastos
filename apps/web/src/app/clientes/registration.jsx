'use client';

import Link from 'next/link';

import { useActionState, useState } from 'react';
import { requiredFields } from '../caja/required-fields';
import { registerCustomer, removeCustomer, updateCustomer } from './actions';
import styles from './customer-management.module.css';

export function CustomerDirectory({ customers, administrator, emptyMessage, error, children }) {
  const [editing, setEditing] = useState(null);
  const selected = customers.find(({ id }) => id === editing);
  return (
    <div className={`till-preparation ${styles.directory}`}>
      <section className="demo-card till-panel" aria-labelledby="customer-form-title">
        <h2 id="customer-form-title">{selected ? 'Editar cliente' : 'Registrar cliente'}</h2>
        <CustomerForm key={selected?.id ?? 'new'} customer={selected} onCancel={selected ? () => setEditing(null) : undefined} />
      </section>
      <section className="demo-card till-panel" id="listado" aria-labelledby="customers-title">
        <h2 id="customers-title">Ver clientes</h2>
        {error && <p role="alert">{error}</p>}
        {!error && !customers.length && <p>{emptyMessage}</p>}
        {customers.length > 0 && (
          <ul className={`till-customers ${styles.customerList}`}>
            {customers.map((customer) => {
              const { id, name, documentNumber, email, contact } = customer;
              return (
                <li key={id}>
                  <details>
                    <summary><strong>{name}</strong> · Identificación {documentNumber}</summary>
                    {email && <p>Correo {email}</p>}
                    {contact && <p>Contacto {contact}</p>}
                    {administrator && <CustomerManagement customer={customer} editing={id === editing} onEdit={() => setEditing(id)} />}
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        {children}
      </section>
    </div>
  );
}

function CustomerForm({ customer, onCancel }) {
  const [result, submit, pending] = useActionState(
    customer ? updateCustomer.bind(null, customer.id) : registerCustomer, null,
  );
  const values = result?.input ?? customer;
  return (
      <form action={submit} className="till-fields" {...requiredFields}>
        <fieldset disabled={pending}>
          <small><Link href="/privacidad" target="_blank" rel="noopener noreferrer">Privacidad en AlPos</Link></small>
          <label>Nombre<input name="name" autoComplete="name" autoFocus={Boolean(customer)}
            defaultValue={values?.name} required maxLength={128} /></label>
          <label>Identificación<input name="documentNumber" autoCapitalize="none" spellCheck={false} pattern="[\p{L}\p{Nd}]+"
            defaultValue={values?.documentNumber} required maxLength={128} /></label>
          <label>Correo<input name="email" type="email" autoComplete="email" defaultValue={values?.email}
            required maxLength={254} /></label>
          <label>Contacto (opcional)<input name="contact" defaultValue={values?.contact} maxLength={128} /></label>
        </fieldset>
        <div className={styles.actions}>
          <button className="mode-button" disabled={pending}>
            {pending ? 'Guardando…' : customer ? 'Guardar cambios' : 'Registrar cliente'}
          </button>
          {onCancel && <button type="button" disabled={pending} onClick={onCancel}>Volver al registro</button>}
        </div>
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.success && <p role="status">{result.success}</p>}
      </form>
  );
}

function CustomerManagement({ customer, editing, onEdit }) {
  const [confirming, setConfirming] = useState(false);
  const [result, remove, pending] = useActionState(removeCustomer.bind(null, customer.id), null);

  return (
    <div className={styles.management}>
      <div className={styles.actions}>
        <button type="button" aria-pressed={editing} aria-label={`Editar cliente ${customer.name}`}
          disabled={pending} onClick={() => { setConfirming(false); onEdit(); }}>
          Editar
        </button>
        <button type="button" aria-expanded={confirming} aria-label={`Eliminar cliente ${customer.name}`}
          disabled={pending} onClick={() => setConfirming(!confirming)}>
          Eliminar
        </button>
      </div>
      {confirming && (
        <form className="till-fields" action={remove}>
          <p>¿Eliminar a {customer.name} de la lista de clientes?</p>
          <div className={styles.actions}>
            <button className="mode-button" disabled={pending}>{pending ? 'Eliminando…' : 'Confirmar eliminación'}</button>
            <button type="button" disabled={pending} onClick={() => setConfirming(false)}>Cancelar</button>
          </div>
          {result?.error && <p role="alert">{result.error}</p>}
        </form>
      )}
    </div>
  );
}
