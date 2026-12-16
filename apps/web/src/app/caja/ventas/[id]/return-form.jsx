'use client';

import { useActionState, useState } from 'react';
import { saveReturn } from './return-action';

export function ReturnForm({ lines, saleId, id, expanded }) {
  const [line, setLine] = useState(1);
  const [replace, setReplace] = useState(false);
  const [result, action, pending] = useActionState(saveReturn.bind(null, saleId, id), null);
  const unit = lines[line - 1].unit;
  return (
    <details id="devoluciones" open={expanded} className="return-form">
      <summary>Registrar devolución</summary>
      <form action={action} className="till-fields">
        <fieldset disabled={pending || result?.success}>
          <label>Producto
            <select name="line" value={line} onChange={e => setLine(Number(e.target.value))}>
              {lines.map(({ name, unit, sold }, index) => (
                <option key={index} value={index + 1}>{name} · {sold} {unit}</option>
              ))}
            </select>
          </label>
          <label>Cantidad devuelta ({unit})<input name="quantity" required inputMode="decimal" /></label>
          <label className="return-check"><input type="checkbox" name="restock" /> Volver a sumar al stock</label>
          <label>Solución
            <select value={replace ? 'replace' : 'discount'} onChange={e => setReplace(e.target.value === 'replace')}>
              <option value="discount">Reducir valor de la venta</option>
              <option value="replace">Entregar más del mismo producto</option>
            </select>
          </label>
          {replace ? (
            <label key="replace">Cantidad a entregar del stock ({unit})
              <input name="replacement" required inputMode="decimal" />
            </label>
          ) : (
            <label key="discount">Descuento (COP)
              <input name="discount" required inputMode="decimal" />
              <small>Primero se reduce la deuda. Devuelve al cliente el excedente.</small>
            </label>
          )}
          <label>Pérdida informativa (COP)
            <input name="loss" placeholder="0" inputMode="decimal" />
            <small>Este dato no modifica el dinero ni el inventario.</small>
          </label>
          <label>Motivo de la devolución<textarea name="reason" required maxLength={500} rows={3} /></label>
          <button className="mode-button">{pending ? 'Registrando…' : 'Confirmar devolución'}</button>
        </fieldset>
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.success && <p role="status">Devolución registrada.</p>}
      </form>
    </details>
  );
}
