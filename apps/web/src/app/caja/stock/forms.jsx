'use client';

import { useActionState, useRef, useState } from 'react';
import { Result } from '../cashier';
import { requiredFields } from '../required-fields';
import { saveStock } from './actions';

function StockForm({ entry, unit, children }) {
  const retry = useRef(null);
  const [formVersion, setFormVersion] = useState(0);
  const [result, submit, pending] = useActionState(async (_, data) => {
    const quantity = String(data.get('quantity') ?? '').trim().replace(',', '.');
    const input = retry.current ?? (entry ? {
      correctionId: crypto.randomUUID(), quantity, revision: entry.revision,
      reason: String(data.get('reason') ?? '').trim(),
    } : {
      entryId: crypto.randomUUID(), quantity, productId: data.get('productId'), unit,
    });
    try {
      const response = await saveStock(entry?.entryId ?? null, input);
      retry.current = response.ambiguous ? input : null;
      if (response.success) setFormVersion((version) => version + 1);
      return response;
    } catch {
      retry.current = input;
      return { error: 'No se pudo confirmar el resultado. Reintenta la misma entrada.', ambiguous: true };
    }
  }, null);
  return (
    <form action={submit} className="till-fields" onReset={(event) => event.preventDefault()} {...requiredFields}>
      <fieldset key={`${entry?.revision ?? 0}:${formVersion}`} disabled={pending || result?.ambiguous}>
        {children}
        <label>{entry ? 'Cantidad corregida (' + entry.formatName + ')' : unit === 'kg' ? 'Cantidad (kg)' : 'Cantidad (unidades)'}
          <input name="quantity" inputMode="decimal" defaultValue={entry?.quantity.replace('.', ',')}
            maxLength={40} required />
        </label>
        {entry && <label>Motivo de la corrección<input name="reason" maxLength={500} required /></label>}
      </fieldset>
      <button className="mode-button" disabled={pending}>
        {pending ? 'Guardando…' : result?.ambiguous ? 'Reintentar' : entry ? 'Guardar corrección' : 'Agregar stock'}
      </button>
      <Result result={result} />
    </form>
  );
}

export function AddStock({ products }) {
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const unit = products.find(({ id }) => id === productId)?.baseUnit === 'g' ? 'kg' : 'unit';
  return (
    <StockForm key={productId} unit={unit}>
      <label>Producto<select name="productId" required value={productId} onChange={(event) => setProductId(event.target.value)}>
        {products.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
    </StockForm>
  );
}

export function CorrectStock({ entry }) {
  return (
    <details>
      <summary>Corregir entrada</summary>
      <StockForm entry={entry} />
    </details>
  );
}
