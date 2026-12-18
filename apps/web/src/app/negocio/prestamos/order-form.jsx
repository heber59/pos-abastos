'use client';

import { useActionState, useState } from 'react';
import { LossFields } from '../../caja/loss-fields';
import { processOrder } from './actions';

function normalized(value) {
  return String(value).trim().replace(',', '.').replace(/^0+(?=\d)/, '')
    .replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

export function OrderForm({ id, kind, ordered, unit }) {
  const [result, submit, pending] = useActionState(processOrder.bind(null, id, kind), null);
  const [quantity, setQuantity] = useState(ordered);
  const receive = kind === 'receive';
  const partial = receive && normalized(quantity) !== normalized(ordered);
  return (
    <form className="till-fields" action={submit} onReset={event => event.preventDefault()}>
      <fieldset disabled={pending}>
        {receive && <>
          <label>Cantidad recibida en {unit === 'kg' ? 'kg' : 'unidades'}
            <input name="quantity" inputMode="decimal" maxLength={32} required value={quantity}
              onChange={event => setQuantity(event.target.value)} />
          </label>
          <LossFields unit={unit} />
          <p>Si recibes menos, se cierra el pedido y el saldo se reduce en proporción a lo recibido.</p>
        </>}
        {(partial || !receive) && <label>{partial ? 'Motivo de la entrega parcial' : 'Motivo del cierre'}
          <textarea name="reason" required maxLength={240} rows={3} />
        </label>}
        {!receive && <label style={{ display: 'flex', alignItems: 'center' }}>
          <input type="checkbox" required style={{ width: '1.5rem' }} />
          {kind === 'loss' ? 'Confirmo el cierre del saldo sin abono' : 'Confirmo que no llegó la mercancía'}
        </label>}
        <button className="mode-button">
          {pending ? 'Registrando…' : receive ? 'Confirmar recepción' : 'Confirmar cierre'}
        </button>
      </fieldset>
      {result?.error && <p role="alert">{result.error}</p>}
      {result?.success && <p role="status">{result.success}</p>}
    </form>
  );
}
