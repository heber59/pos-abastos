'use client';

import { LossFields } from '../loss-fields';

import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { saveCode, addProduct, addPurchase, uploadImage } from '../actions';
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
      {result?.purchaseId && !pending && <p>
        <Link href={'/negocio/compras/' + encodeURIComponent(result.purchaseId)}>Ver o cancelar la compra registrada</Link>
      </p>}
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

function Purchase({ products, suppliers }) {
  const [credit, setCredit] = useState(false);
  const [received, setReceived] = useState(false);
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
      if (result.success) { setPurchaseId(''); setPreview(''); setCredit(false); }
      return result;
    } catch {
      purchaseRetry.current = input;
      return { error: 'No se pudo confirmar el resultado. Reintenta la misma compra.', ambiguous: true };
    }
  }
  return (
    <Step id="compra" title="Compra de inventario" label={credit ? 'Registrar en cartera' : 'Registrar compra'} action={purchase} transientSuccess>
      <label>Forma de pago
        <select value={credit ? 'credit' : 'cash'} onChange={e => setCredit(e.target.value === 'credit')}>
          <option value="cash">Al contado</option>
          <option value="credit">A crédito</option>
        </select>
      </label>
      {credit && <>
        <label>Proveedor
          <select name="supplierId" required defaultValue="">
            <option value="">{!suppliers ? 'Error al consultar proveedores' : suppliers.length ? 'Elige un proveedor' : 'Registra un proveedor'}</option>
            {suppliers?.map(s => <option key={s.id} value={s.id}>{s.name} · {s.documentNumber}</option>)}
          </select>
        </label>
        <Link href="/negocio/proveedores">Registrar proveedor</Link>
        <label>Vencimiento<input name="dueDate" type="date" required /></label>
        <label style={{ display: 'flex', alignItems: 'center' }}>
          <input type="checkbox" name="received" value="yes" checked={received} onChange={e => setReceived(e.target.checked)} style={{ width: '1.5rem' }} />
          Recibí toda la mercancía
        </label>
        <small>Si queda pendiente, registra después lo recibido en Cartera para actualizar el stock y habilitar abonos.</small>
      </>}
      <Products products={products} selected={purchaseId} onChange={(event) => setPurchaseId(event.target.value)} />
      <input type="hidden" name="unit" value={unit} />
      <label>Cantidad {product && (unit === 'kg' ? '(kg)' : '(unidades)')}
        <input key={purchaseId} name="quantity" inputMode="decimal" required />
      </label>
      {!credit || received ? <LossFields key={purchaseId} unit={unit} /> :
        <small>Podrás indicar la merma al confirmar la recepción en Cartera.</small>}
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

function CodeEditor({ products }) {
  const [id, select] = useState('');
  const product = products.find(item => item.id === id);
  return <Step title="Código de producto" label="Guardar código" action={saveCode}>
    <Products products={products} selected={id} onChange={event => select(event.target.value)} />
    {product && <label>Código (opcional)
      <input type="hidden" name="previousCode" value={product.code ?? ''} />
      <input key={id + ':' + product.code} name="code" maxLength={64} defaultValue={product.code ?? ''} />
    </label>}
  </Step>;
}

export function Preparation({ products, paymentOptions, section, suppliers, option }) {
  return (
    <div className="till-preparation">
      {(!section || option === 'crear') && <Step id="producto" title="Producto por kilogramo" label="Crear producto" action={addProduct}>
        <label>Nombre del producto<input name="name" required maxLength={128} /></label>
        <label>Código (opcional)<input name="code" maxLength={64} /></label>
      </Step>}
      {products.length > 0 && (!section || option === 'crear') && <CodeEditor products={products} />}
      {products.length > 0 && (!section || option === 'crear') && (
          <Step title="Imagen" label="Guardar imagen" action={upload}>
            <Products products={products} />
            <label>Archivo de imagen<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
          </Step>
      )}
      {products.length > 0 && (!section || section === 'inventario') && <Purchase products={products} suppliers={suppliers} />}
      {!products.length && option === 'presentacion' && <p>Crea un producto antes de definir su presentación.</p>}
      {products.length > 0 && (!section || option === 'presentacion') && (
        <div className="till-full-row"><ProductFormats products={products} /></div>
      )}
      {!products.length && (!section || section === 'inventario') && <p id="compra">Crea un producto para registrar su primera compra.</p>}
      {(!section || section === 'pagos') && <PaymentPreparation paymentOptions={paymentOptions} />}
    </div>
  );
}
