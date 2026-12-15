'use client';

import { useActionState, useRef, useState } from 'react';
import { requiredFields } from '../required-fields';
import { formatAmount } from './format-amount';
import { saveProductFormat } from './format-actions';

function FormatForm({ product, format, onSaved }) {
  const existing = format && {
    id: format.id, name: format.name, amount: formatAmount(format, product.baseUnit),
    saleEnabled: format.saleEnabled,
  };
  const submissionId = useRef(null);
  const [result, action, pending] = useActionState(async (_, data) => {
    if (!existing) {
      submissionId.current ??= crypto.randomUUID();
      data.set('newFormatId', submissionId.current);
    }
    const next = await saveProductFormat(existing, data);
    if (next.success) onSaved(next.success);
    return next;
  }, null);
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing?.amount.replace('.', ',') ?? '');

  return (
    <form action={action} className="till-fields" {...requiredFields}>
      <input type="hidden" name="productId" value={product.id} />
      <fieldset disabled={pending}>
        <label>Nombre de la presentación
          <input name="formatName" required maxLength={128} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>{product.baseUnit === 'g' ? 'Kilogramos por presentación' : 'Unidades por presentación'}
          <input name="amount" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} />
        </label>
        <button className="mode-button">{pending ? 'Guardando…' : existing ? 'Guardar cambios' : 'Crear presentación'}</button>
        {existing && <button type="submit" name="operation" value="remove" formNoValidate>Eliminar presentación</button>}
      </fieldset>
      {result?.error && <p className="catalog-error" role="alert">{result.error}</p>}
    </form>
  );
}

export function ProductFormats({ products }) {
  const [productId, setProductId] = useState('');
  const [formatId, setFormatId] = useState('');
  const [notice, setNotice] = useState('');
  const [formVersion, setFormVersion] = useState(0);
  if (!products.length) return null;
  const product = products.find(({ id }) => id === productId);
  const available = product?.formats.filter(({ kind, id }) =>
    kind === 'fixed' && (product.baseUnit !== 'g' || id !== 'kg')) ?? [];
  const format = available.find(({ id }) => id === formatId);

  function saved(message) {
    setNotice(message);
    setFormVersion((version) => version + 1);
    setFormatId('');
  }

  return (
    <section className="demo-card till-panel">
      <h2>Presentación del producto</h2>
      <p>Indica cómo se empaca el producto para la venta y cuánto contiene cada empaque. Por ejemplo, una caja de 10 kg.</p>
      <div className="till-fields">
        <label>Producto
          <select value={productId} onChange={(event) => {
            setProductId(event.target.value);
            setFormatId('');
            setNotice('');
          }}>
            <option value="" disabled>Selecciona un producto</option>
            {products.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        {available.length > 0 && (
          <label>Presentación
            <select value={format?.id ?? ''} onChange={(event) => {
              setFormatId(event.target.value);
              setNotice('');
            }}>
              <option value="">Nueva presentación</option>
              {available.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
        {product && <FormatForm key={product.id + ':' + JSON.stringify(format) + ':' + formVersion}
          product={product} format={format} onSaved={saved} />}
        {notice && <p role="status">{notice}</p>}
      </div>
    </section>
  );
}
