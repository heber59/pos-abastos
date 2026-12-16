'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { addProduct, addPurchase, uploadImage } from '../actions';
import { Result } from '../cashier';
import { requiredFields } from '../required-fields';
import { formatMoneyInput, moneyInputAmount } from '../values';
import { prepareImage } from './image';
import { PaymentPreparation } from './payment-preparation';
import { ProductFormats } from './product-formats';

function Step({ id, title, action, label, children, transientSuccess = false }) {
  const [result, submit, pending] = useActionState(action, null);
  const [dismissed, setDismissed] = useState(null);
  useEffect(() => {
    if (!transientSuccess || !result?.success) return;
    const timer = setTimeout(() => setDismissed(result), 4000);
    return () => clearTimeout(timer);
  }, [result, transientSuccess]);
  return (
    <section id={id} className="demo-card till-panel">
      <h2>{title}</h2>
      <form action={submit} className="till-fields" {...requiredFields}>
        {children && <fieldset disabled={pending || result?.ambiguous}>{children}</fieldset>}
        <button className="mode-button" disabled={pending}>
          {pending ? 'Guardando…' : result?.ambiguous ? 'Reintentar compra' : label}
        </button>
        {transientSuccess && result?.success ? (
          <p className="till-flag" role="status" hidden={dismissed === result}>{result.success}</p>
        ) : <Result result={result} />}
      </form>
    </section>
  );
}

function Products({ products, selected, onChange }) {
  return (
    <label>Producto
      <select name="productId" required value={selected} onChange={onChange} defaultValue={selected === undefined ? '' : undefined}>
        <option value="" disabled>Selecciona un producto</option>
        {products.map((product) => <option value={product.id} key={product.id}>{product.name}</option>)}
      </select>
    </label>
  );
}

async function upload(_, form) {
  let image;
  try {
    image = await prepareImage(form.get('image'));
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo preparar la imagen.' };
  }
  form.set('image', image);
  return uploadImage(null, form);
}

function formatCost(event) {
  const field = event.currentTarget;
  field.value = formatMoneyInput(field.value);
}

function Purchase({ products }) {
  const [purchaseId, setPurchaseId] = useState('');
  const [preview, setPreview] = useState('');
  const purchaseRetry = useRef(null);
  const product = products.find(item => item.id === purchaseId);
  const unit = product?.baseUnit === 'g' ? 'kg' : 'unit';

  async function purchase(_, form) {
    const input = purchaseRetry.current ?? form;
    if (!purchaseRetry.current) {
      const cost = moneyInputAmount(input.get('cost'));
      if (!cost) return { error: 'Escribe un costo válido en pesos colombianos.' };
      input.set('purchaseId', crypto.randomUUID());
      input.set('cost', cost);
    }
    try {
      const result = await addPurchase(null, input);
      purchaseRetry.current = result.ambiguous ? input : null;
      if (result.success) { setPurchaseId(''); setPreview(''); }
      return result;
    } catch {
      purchaseRetry.current = input;
      return { error: 'No se pudo confirmar el resultado. Reintenta la misma compra.', ambiguous: true };
    }
  }
  return (
    <Step id="compra" title="Compra pagada" label="Registrar compra" action={purchase} transientSuccess>
      <Products products={products} selected={purchaseId} onChange={(event) => setPurchaseId(event.target.value)} />
      <input type="hidden" name="unit" value={unit} />
      <label>Cantidad {product && (unit === 'kg' ? '(kg)' : '(unidades)')}
        <input key={purchaseId} name="quantity" inputMode="decimal" required />
      </label>
      <label>Fecha<input type="date" name="date" required /></label>
      <label>Costo total (COP)<input name="cost" inputMode="decimal" required onBlur={formatCost}
        onChange={e => setPreview(moneyInputAmount(e.target.value) ? formatMoneyInput(e.target.value) : '')}
        onFocus={(event) => {
          if (event.currentTarget.value.startsWith('$')) {
            event.currentTarget.value = moneyInputAmount(event.currentTarget.value).replace('.', ',');
          }
        }} /><output aria-live="polite">{preview}</output></label>
    </Step>
  );
}

export function Preparation({ products, paymentOptions, section }) {
  return (
    <div className="till-preparation">
      {(!section || section === 'productos') && <Step id="producto" title="Producto por kilogramo" label="Crear producto" action={addProduct}>
        <label>Nombre del producto<input name="name" required maxLength={128} /></label>
      </Step>}
      {products.length > 0 && (!section || section === 'productos') && (
          <Step title="Imagen" label="Guardar imagen" action={upload}>
            <Products products={products} />
            <label>Archivo de imagen<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
          </Step>
      )}
      {products.length > 0 && (!section || section === 'inventario') && <Purchase products={products} />}
      {products.length > 0 && (!section || section === 'productos') && (
        <div className="till-full-row"><ProductFormats products={products} /></div>
      )}
      {!products.length && (!section || section === 'inventario') && <p id="compra">Crea un producto para registrar su primera compra.</p>}
      {(!section || section === 'pagos') && <PaymentPreparation paymentOptions={paymentOptions} />}
    </div>
  );
}
