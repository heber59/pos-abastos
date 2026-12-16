'use client';

import { useActionState, useState } from 'react';

export function ProductRemoval({ products, action }) {
  const [archived, setArchived] = useState(false);
  const [selected, setSelected] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [result, submit, pending] = useActionState(async (_, form) => {
    const response = await action(null, form);
    if (response.success) setSelected('');
    setConfirm(false);
    return response;
  }, null);
  const list = products.filter(p => p.archived === archived);
  const product = list.find(p => p.id === selected);
  const label = archived ? 'Restaurar producto' : 'Eliminar producto';
  return (
    <section className="demo-card till-panel" id="eliminar-producto">
      <h2>{label}</h2>
      <form className="till-fields" action={submit} onSubmit={e => { if (!confirm || !product) e.preventDefault(); }}>
        <fieldset disabled={pending}>
          <label>Catálogo
            <select value={archived ? 'removed' : 'active'} disabled={confirm}
              onChange={e => { setArchived(e.target.value === 'removed'); setSelected(''); }}>
              <option value="active">Activos</option>
              <option value="removed">Eliminados</option>
            </select>
          </label>
          {!list.length ? <p>No hay productos en esta lista.</p> : (
            <label>Producto
              <select value={selected} disabled={confirm} onChange={e => setSelected(e.target.value)}>
                <option value="">Selecciona un producto</option>
                {list.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
          {product && confirm ? <>
            <input type="hidden" name="id" value={product.id} />
            <input type="hidden" name="revision" value={product.revision} />
            <input type="hidden" name="operation" value={archived ? 'restore' : 'remove'} />
            <p role="alert">¿{archived ? 'Restaurar' : 'Eliminar'} <strong>{product.name}</strong>?
              {archived ? ' Volverá a estar disponible en el catálogo.' :
                ' Se ocultará en ventas e inventario. Se conservarán los movimientos y el nombre para poder restaurarlo.'}</p>
            <button className="mode-button">{pending ? 'Guardando…' : archived ? 'Confirmar restauración' : 'Confirmar eliminación'}</button>
            <button type="button" onClick={() => setConfirm(false)}>Cancelar</button>
          </> : <button type="button" disabled={!product} onClick={event => { event.preventDefault(); setConfirm(true); }}>{label}</button>}
        </fieldset>
        {!confirm && result?.error && <p role="alert">{result.error}</p>}
        {!confirm && result?.success && <p role="status">{result.success}</p>}
      </form>
    </section>
  );
}
