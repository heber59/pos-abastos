'use client';

import { useActionState, useRef, useState } from 'react';
import { addProduct, addPurchase, enableCash, uploadImage } from '../actions';
import { Result } from '../cashier';
import { prepareImage } from './image';

function Step({ id, title, action, label, children }) {
  const [result, submit, pending] = useActionState(action, null);
  return (
    <section id={id} className="demo-card till-panel">
      <h2>{title}</h2>
      <form action={submit} className="till-fields">
        {children && <fieldset disabled={pending || result?.ambiguous}>{children}</fieldset>}
        <button className="mode-button" disabled={pending}>
          {pending ? 'Guardando…' : result?.ambiguous ? 'Reintentar compra' : label}
        </button>
        <Result result={result} />
      </form>
    </section>
  );
}

function Products({ products, selected, onChange }) {
  return (
    <label>Producto
      <select name="productId" required defaultValue={selected ?? ''} onChange={onChange}>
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

export function Preparation({ products, cashAvailable, section }) {
  const [purchaseId, setPurchaseId] = useState('');
  const purchaseRetry = useRef(null);
  const formats = products.find((product) => product.id === purchaseId)?.formats
    .filter(({ kind, purchaseEnabled }) => kind === 'fixed' && purchaseEnabled) ?? [];

  async function purchase(_, form) {
    const input = purchaseRetry.current ?? form;
    if (!purchaseRetry.current) input.set('purchaseId', crypto.randomUUID());
    try {
      const result = await addPurchase(null, input);
      purchaseRetry.current = result.ambiguous ? input : null;
      if (result.success) setPurchaseId('');
      return result;
    } catch {
      purchaseRetry.current = input;
      return { error: 'No se pudo confirmar el resultado. Reintenta la misma compra.', ambiguous: true };
    }
  }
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
      {products.length > 0 && (!section || section === 'inventario') && (
          <Step id="compra" title="Compra pagada" label="Registrar compra" action={purchase}>
            <Products products={products} selected={purchaseId} onChange={(event) => setPurchaseId(event.target.value)} />
            <label>Formato<select name="formatId" key={purchaseId} required>
              {formats.map((format) => <option key={format.id} value={format.id}>{format.name}</option>)}
            </select></label>
            <label>Fecha<input type="date" name="date" required /></label>
            <label>Cantidad<input name="quantity" inputMode="decimal" required /></label>
            <label>Costo total (COP)<input name="cost" inputMode="decimal" required /></label>
          </Step>
      )}
      {!products.length && (!section || section === 'inventario') && <p id="compra">Crea un producto para registrar su primera compra.</p>}
      {(!section || section === 'pagos') && (cashAvailable ? <p role="status">Efectivo habilitado.</p>
        : <Step title="Efectivo" label="Habilitar efectivo" action={enableCash} />)}
    </div>
  );
}
