'use client';

import { useActionState, useState } from 'react';
import { sellerAreas } from '../../../features/access/seller-permissions';
import { AccessForm } from '../../acceso/forms';
import { removeSeller, updateSeller } from './actions';
import styles from './sellers.module.css';

export function CreateSeller() {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={styles.create}>
      <button type="button" className="mode-button" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Ocultar formulario' : 'Crear vendedor'}
      </button>
      {expanded && <div className="demo-card"><AccessForm /></div>}
    </div>
  );
}

export function SellerControl({ seller }) {
  const [result, action, pending] = useActionState(updateSeller.bind(null, seller.staffId), null);
  const [removal, remove, removing] = useActionState(removeSeller.bind(null, seller.staffId), null);
  const [confirming, setConfirming] = useState(false);
  return (
    <details className={styles.seller}>
      <summary>{seller.login} <span> · {seller.active ? 'Activo' : 'Inactivo'}</span></summary>
      <form action={action} className={styles.form} onReset={(event) => event.preventDefault()}>
        <fieldset disabled={pending || confirming}>
          <legend>Permisos de {seller.login}</legend>
          {sellerAreas.map(({ id, label, description }) => (
            <label key={id}>
              <input type="checkbox" name="permissions" value={id} defaultChecked={seller.permissions.includes(id)} />
              <span><strong>{label}</strong><small>{description}</small></span>
            </label>
          ))}
        </fieldset>
        <button className="mode-button" disabled={pending || confirming}>{pending ? 'Guardando…' : 'Guardar cambios'}</button>
        {result?.error && <p className="catalog-error" role="alert">{result.error}</p>}
        {result?.success && <p role="status">{result.success}</p>}
      </form>
      {confirming ? (
        <form className={styles.form} action={remove}>
          <p>¿Eliminar a {seller.login}? Se cerrarán sus sesiones activas.</p>
          <div className="business-actions">
            <button className="mode-button" disabled={removing}>Confirmar eliminación</button>
            <button type="button" className="mode-button action-link-secondary" disabled={removing}
              onClick={() => setConfirming(false)}>Cancelar</button>
          </div>
          {removal?.error && <p className="catalog-error" role="alert">{removal.error}</p>}
        </form>
      ) : (
        <button type="button" className={`mode-button action-link-secondary ${styles.remove}`} disabled={pending}
          onClick={() => setConfirming(true)}>Eliminar vendedor</button>
      )}
    </details>
  );
}
