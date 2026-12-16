'use client';

import { useActionState, useState } from 'react';

export function ProductRemoval({ products, action, seasonal }) {
  const [inactive, setInactive] = useState(false);
  const [selected, setSelected] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [result, submit, pending] = useActionState(async (_, form) => {
    const response = await action(null, form);
    if (response.success) setSelected('');
    setConfirm(false);
    return response;
  }, null);
  const list = products.filter(p => seasonal ? !p.archived && p.suspended === inactive : p.archived === inactive);
  const product = list.find(p => p.id === selected);
  const verb = seasonal ? (inactive ? 'Reactivar' : 'Suspender') : (inactive ? 'Restaurar' : 'Eliminar');
  const label = verb + ' producto';
  return (
    <section className="demo-card till-panel">
      <h2>{label}</h2>
      {seasonal && <p>Suspende las ventas fuera de temporada. Podrás consultar y ajustar el stock en Inventario.</p>}
      <form className="till-fields" action={submit} onSubmit={e => { if (!confirm || !product) e.preventDefault(); }}>
        <fieldset disabled={pending}>
          <label>Catálogo
            <select value={inactive ? 'inactive' : 'active'} disabled={confirm}
              onChange={e => { setInactive(e.target.value === 'inactive'); setSelected(''); }}>
              <option value="active">{seasonal ? 'Disponibles para venta' : 'En catálogo'}</option>
              <option value="inactive">{seasonal ? 'Suspendidos' : 'Eliminados'}</option>
            </select>
          </label>
          {!list.length ? <p>No hay productos en esta lista.</p> : (
            <label>Producto
              <select value={selected} disabled={confirm} onChange={e => setSelected(e.target.value)}>
                <option value="">Selecciona un producto</option>
                {list.map(p => <option value={p.id} key={p.id}>{p.name}{!seasonal && p.suspended ? ' · Suspendido' : ''}</option>)}
              </select>
            </label>
          )}
          {product && confirm ? <>
            <input type="hidden" name="id" value={product.id} />
            <input type="hidden" name="revision" value={product.revision} />
            <input type="hidden" name="operation" value={verb.toLowerCase()} />
            <p role="alert">¿{verb} <strong>{product.name}</strong>?
              {inactive ? ' Volverá a estar disponible para la venta.' : seasonal ? ' Se ocultará de Ventas hasta que lo reactives.' :
                ' Se ocultará en ventas e inventario. Se conservarán los movimientos y el nombre para poder restaurarlo.'}</p>
            <button className="mode-button">{pending ? 'Guardando…' : 'Confirmar y ' + verb.toLowerCase()}</button>
            <button type="button" onClick={() => setConfirm(false)}>Cancelar</button>
          </> : <button type="button" disabled={!product} onClick={event => { event.preventDefault(); setConfirm(true); }}>{label}</button>}
        </fieldset>
        {!confirm && result?.error && <p role="alert">{result.error}</p>}
        {!confirm && result?.success && <p role="status">{result.success}</p>}
      </form>
    </section>
  );
}
