'use client';

import { useActionState } from 'react';
import { sellerAreas } from '../../../features/access/seller-permissions';
import { updateSeller } from './actions';
import styles from './sellers.module.css';

export function SellerControl({ seller }) {
  const [result, action, pending] = useActionState(updateSeller.bind(null, seller.staffId), null);
  return (
    <details className={styles.seller}>
      <summary>{seller.login} <span> · {seller.active ? 'Activo' : 'Inactivo'}</span></summary>
      <form action={action} className={styles.form} onReset={(event) => event.preventDefault()}>
        <fieldset disabled={pending}>
          <legend>Permisos de {seller.login}</legend>
          {sellerAreas.map(({ id, label, description }) => (
            <label key={id}>
              <input type="checkbox" name="permissions" value={id} defaultChecked={seller.permissions.includes(id)} />
              <span><strong>{label}</strong><small>{description}</small></span>
            </label>
          ))}
          <label><input type="checkbox" name="active" defaultChecked={seller.active} /><span>Acceso activo</span></label>
        </fieldset>
        <button className="mode-button" disabled={pending}>{pending ? 'Guardando…' : 'Guardar cambios'}</button>
        {result?.error && <p className="catalog-error" role="alert">{result.error}</p>}
        {result?.success && <p role="status">{result.success}</p>}
      </form>
    </details>
  );
}
