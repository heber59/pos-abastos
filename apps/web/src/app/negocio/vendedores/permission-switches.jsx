import { useState } from 'react';
import { sellerAreas } from '../../../features/access/seller-permissions';
import styles from './sellers.module.css';

export function PermissionSwitches({ seller, disabled }) {
  const [enabled, setEnabled] = useState(() => seller?.permissions ?? sellerAreas.map(area => area.id));
  return <div className={styles.form}>
    <fieldset disabled={disabled}>
      <legend>{seller ? 'Permisos de ' + seller.login : 'Permisos del vendedor'}</legend>
      {sellerAreas.map(({ id, label, description }) => (
        <label key={id}>
          <input type="checkbox" role="switch" name="permissions" value={id} checked={enabled.includes(id)}
            onChange={event => setEnabled(event.target.checked ? [...enabled, id] : enabled.filter(item => item !== id))} />
          <span><strong>{label}</strong><small>{description}</small></span>
        </label>
      ))}
      {!enabled.length && <small>Sin permisos, el vendedor no podrá abrir ninguna sección.</small>}
    </fieldset>
  </div>;
}
