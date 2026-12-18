import { useState } from 'react';
import { sellerAreas, legacyAreas } from '../../../features/access/seller-permissions';
import styles from './sellers.module.css';

export function PermissionSwitches({ seller, disabled, allowed }) {
  const [enabled, setEnabled] = useState(() => seller?.permissions ?? legacyAreas.filter(id => allowed.includes(id)));
  return <div className={styles.form}>
    <fieldset disabled={disabled}>
      <legend>{seller ? 'Permisos de ' + seller.login : 'Permisos del perfil'}</legend>
      {sellerAreas.filter(area => allowed.includes(area.id)).map(({ id, label, description }) => (
        <label key={id}>
          <input type="checkbox" role="switch" name="permissions" value={id} checked={enabled.includes(id)}
            onChange={event => setEnabled(event.target.checked ? [...enabled, id] : enabled.filter(item => item !== id))} />
          <span><strong>{label}</strong><small>{description}</small></span>
        </label>
      ))}
      {!enabled.length && <small>Sin permisos, el perfil no podrá abrir ninguna sección.</small>}
    </fieldset>
  </div>;
}
