'use client';

import { useActionState, useState } from 'react';
import { stockLabel } from '../../caja/values';

export function WarehouseForm({ action, source, candidates }) {
  const [result, submit, pending] = useActionState(action, null);
  return (
    <form className="till-fields" action={submit}>
      <input type="hidden" name="source" value={source.id} />
      <p>Este vínculo es permanente. Solo permite trasladar desde la bodega hacia la tienda.</p>
      <label>Tienda que recibirá los productos
        <select name="destination" required>
          <option value="">Selecciona la tienda</option>
          {candidates.map(b => <option key={b.id} value={b.id}>{b.name} ({b.id})</option>)}
        </select>
      </label>
      <label style={{ display: 'flex', alignItems: 'center' }}>
        <input type="checkbox" required style={{ width: '1.4rem' }} />
        Confirmo que {source.name} ({source.id}) es la bodega de origen
      </label>
      {result?.error && <p role="alert">{result.error}</p>}
      {result?.success && <p role="status">Tienda vinculada a esta bodega.</p>}
      <button type="submit" className="mode-button" disabled={pending}>
        {pending ? 'Vinculando…' : 'Vincular tienda'}
      </button>
    </form>
  );
}

export function TransferForm({ source, destinations, action, initialId }) {
  const [result, submit, pending] = useActionState(action, null);
  const [id] = useState(initialId);
  return (
    <>
      {result?.success && <p role="status">Traslado registrado. Referencia {result.success}</p>}
      {result?.error && <p role="alert">{result.error}</p>}
      <TransferFields key={result?.reference ?? id} reference={result?.reference ?? id}
        source={source} destinations={destinations} submit={submit} pending={pending} />
    </>
  );
}

function TransferFields({ reference, source, destinations, submit, pending }) {
  const [destinationId, setDestination] = useState('');
  const [productId, setProduct] = useState('');
  const [targetId, setTarget] = useState('');
  const [quantity, setQuantity] = useState('');
  const destination = destinations.find(b => b.id === destinationId);
  const product = source.products.find(p => p.id === productId);
  const matches = destination?.products.filter(p => p.baseUnit === product?.baseUnit
    && p.name.trim().toLowerCase() === product.name.trim().toLowerCase()) ?? [];
  const target = matches.length === 1 ? matches[0] : matches.find(p => p.id === targetId);
  const weight = product?.baseUnit === 'g';
  return (
    <form action={submit} className="till-fields">
      <input type="hidden" name="source" value={source.id} />
      <input type="hidden" name="transferId" value={reference} />
      <input type="hidden" name="unit" value={weight ? 'kg' : 'unit'} />
      <input type="hidden" name="targetProduct" value={target?.id ?? ''} />
      <fieldset disabled={pending}>
        <legend>Destino y mercancía</legend>
        <label>Negocio de destino
          <select name="destination" value={destinationId} required
            onChange={event => { setDestination(event.target.value); setTarget(''); }}>
            <option value="">Selecciona un negocio</option>
            {destinations.map(b => <option key={b.id} value={b.id}>{b.name} ({b.id})</option>)}
          </select>
        </label>
        <label>Producto de origen
          <select name="product" value={productId} required
            onChange={event => { setProduct(event.target.value); setTarget(''); }}>
            <option value="">Selecciona un producto</option>
            {source.products.map(p => <option key={p.id} value={p.id}>{p.name} · {stockLabel(p)}</option>)}
          </select>
        </label>
        {destination && product && !matches.length && (
          <p role="status">Registra {product.name} en el destino con el mismo nombre y unidad antes de trasladarlo.</p>
        )}
        {matches.length > 1 && <label>Producto de destino
          <select required value={targetId} onChange={event => setTarget(event.target.value)}>
            <option value="">Elige la referencia</option>
            {matches.map(p => <option key={p.id} value={p.id}>{p.name} · {p.id} · {stockLabel(p)}</option>)}
          </select>
        </label>}
        {target && <>
          <p>Stock en {destination.name} antes del traslado de {target.name} · {stockLabel(target)}</p>
          <label>Cantidad en {weight ? 'kg' : 'unidades'}
            <input name="quantity" inputMode="decimal" required maxLength={32} value={quantity}
              onChange={event => setQuantity(event.target.value)} />
          </label>
          <button type="submit" disabled={!quantity.trim()} className="mode-button">
            {pending ? 'Trasladando…' : 'Trasladar a ' + destination.name + ' por $0'}
          </button>
        </>}
      </fieldset>
    </form>
  );
}
