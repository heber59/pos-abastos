'use client';

import { useActionState, useState } from 'react';
import { requiredFields } from '../caja/required-fields';
import { registerCustomer, removeCustomer, updateCustomer } from './actions';
import styles from './customer-management.module.css';

export function Registration() {
  return (
    <section className="demo-card till-panel" id="registrar" aria-labelledby="register-customer-title">
      <h2 id="register-customer-title">Registrar cliente</h2>
      <CustomerForm />
    </section>
  );
}

function CustomerForm({ customer }) {
  const [result, submit, pending] = useActionState(
    customer ? updateCustomer.bind(null, customer.id) : registerCustomer, null,
  );
  const values = result?.input ?? customer;
  return (
      <form action={submit} className="till-fields" {...requiredFields}>
        <fieldset disabled={pending}>
          <label>Nombre<input name="name" autoComplete="name" defaultValue={values?.name} required maxLength={128} /></label>
          <label>Cédula<input name="documentNumber" inputMode="numeric" pattern="[0-9]+"
            defaultValue={values?.documentNumber} required maxLength={128} /></label>
          <label>Correo<input name="email" type="email" autoComplete="email" defaultValue={values?.email}
            required maxLength={254} /></label>
          <label>Contacto (opcional)<input name="contact" defaultValue={values?.contact} maxLength={128} /></label>
        </fieldset>
        <button className="mode-button" disabled={pending}>
          {pending ? 'Guardando…' : customer ? 'Guardar cambios' : 'Registrar cliente'}
        </button>
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.success && <p role="status">{result.success}</p>}
      </form>
  );
}

export function CustomerManagement({ customer }) {
  const [action, setAction] = useState(null);
  const [result, remove, pending] = useActionState(removeCustomer.bind(null, customer.id), null);
  const editing = action === 'edit';
  const confirming = action === 'delete';

  return (
    <div className={styles.management}>
      <div className={styles.actions}>
        <button type="button" aria-expanded={editing} aria-label={`Editar cliente ${customer.name}`}
          disabled={pending} onClick={() => setAction(editing ? null : 'edit')}>
          Editar
        </button>
        <button type="button" aria-expanded={confirming} aria-label={`Eliminar cliente ${customer.name}`}
          disabled={pending} onClick={() => setAction(confirming ? null : 'delete')}>
          Eliminar
        </button>
      </div>
      {editing && <CustomerForm customer={customer} />}
      {confirming && (
        <form className="till-fields" action={remove}>
          <p>¿Eliminar a {customer.name} de la lista de clientes?</p>
          <div className={styles.actions}>
            <button className="mode-button" disabled={pending}>{pending ? 'Eliminando…' : 'Confirmar eliminación'}</button>
            <button type="button" disabled={pending} onClick={() => setAction(null)}>Cancelar</button>
          </div>
          {result?.error && <p role="alert">{result.error}</p>}
        </form>
      )}
    </div>
  );
}
