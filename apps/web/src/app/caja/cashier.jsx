'use client';

import { useActionState, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { confirmSale, createCustomer, findCustomer } from './actions';
import { cashTotal, cop, stockLabel } from './values';

export function Result({ result }) {
  return result?.error
    ? <p className="catalog-error" role="alert">{result.error}</p>
    : result?.success && <p role="status">{result.success}</p>;
}

function CustomerPicker({ onSelect }) {
  const [result, search, pending] = useActionState(findCustomer, null);
  return (
    <section>
      <h2>Cliente</h2>
      <form action={search} className="till-fields">
        <label>Cédula<input name="documentNumber" required maxLength={128} /></label>
        <button disabled={pending}>{pending ? 'Buscando…' : 'Buscar cliente'}</button>
        <Result result={result} />
      </form>
      {result?.customers?.length > 0 && (
        <ul className="till-customers">{result.customers.map((customer) => (
          <li key={customer.id}><button onClick={() => onSelect(customer)}>{customer.name}</button></li>
        ))}</ul>
      )}
      {result?.customers?.length === 0 && (
        <CustomerCreation key={result.documentNumber} documentNumber={result.documentNumber} onSelect={onSelect} />
      )}
    </section>
  );
}

function CustomerCreation({ documentNumber, onSelect }) {
  const [result, action, pending] = useActionState(async (previous, form) => {
    const next = await createCustomer(documentNumber, previous, form);
    if (next.customer) onSelect(next.customer);
    return next;
  }, null);
  return (
    <form action={action} className="till-fields">
      <p role="status">No encontramos esa cédula.</p>
      <label>Nombre<input name="name" required maxLength={128} /></label>
      <button disabled={pending}>{pending ? 'Guardando…' : 'Crear cliente'}</button>
      <Result result={result} />
    </form>
  );
}

export function Cashier({ products, cashAvailable }) {
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [product, setProduct] = useState(null);
  const [formatId, setFormat] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [saleId, setSaleId] = useState('');
  const [retry, setRetry] = useState(null);
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();
  const locked = pending || retry !== null;
  const total = cashTotal(quantity, price);
  const formats = product?.formats.filter(({ kind, saleEnabled }) => kind === 'fixed' && saleEnabled) ?? [];
  function selectProduct(next) {
    setProduct(next);
    setFormat(next.formats.find(({ kind, saleEnabled }) => kind === 'fixed' && saleEnabled)?.id ?? '');
    setSaleId((current) => current || crypto.randomUUID());
  }

  function sell(event) {
    event.preventDefault();
    const input = retry ?? new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const response = await confirmSale(null, input);
        if (response.saleId) {
          setRetry(input);
          router.replace('/caja/ventas/' + encodeURIComponent(response.saleId));
          return;
        }
        setRetry(response.ambiguous ? input : null);
        setResult(response);
      } catch {
        setRetry(input);
        setResult({ error: 'No se pudo confirmar el resultado. Reintenta el mismo cobro.' });
      }
    });
  }

  return (
    <div className="till-layout">
      <section>
        <h2>Productos</h2>
        {!products.length && <p>No hay productos disponibles.</p>}
        <div className="till-products">
          {products.map((item) => (
            <button type="button" className="till-product" key={item.id}
              aria-pressed={product?.id === item.id} onClick={() => selectProduct(item)} disabled={locked}>
              {item.hasImage
                ? <img src={'/caja/productos/' + encodeURIComponent(item.id) + '/imagen'} alt="" />
                : <span className="till-placeholder" aria-hidden="true" />}
              <strong>{item.name}</strong>
              <span>{stockLabel(item)}</span>
            </button>
          ))}
        </div>
      </section>
      <div className="demo-card till-panel">
        {customer
          ? <p>Cliente: <strong>{customer.name}</strong> <button disabled={locked} onClick={() => setCustomer(null)}>Cambiar</button></p>
          : <CustomerPicker onSelect={setCustomer} />}
        {product && <form onSubmit={sell} className="till-fields">
          <input type="hidden" name="saleId" value={saleId} />
          <input type="hidden" name="customerId" value={customer?.id ?? ''} />
          <input type="hidden" name="productId" value={product.id} />
          <label>Formato<select name="formatId" value={formatId} onChange={(e) => setFormat(e.target.value)} required disabled={locked}>
            {formats.map((format) => <option key={format.id} value={format.id}>{format.name}</option>)}
          </select></label>
          <label>Cantidad<input name="quantity" required inputMode="decimal" value={quantity}
            onChange={(e) => setQuantity(e.target.value)} readOnly={locked} /></label>
          <label>Precio por formato (COP)<input name="unitPrice" required inputMode="decimal" value={price}
            onChange={(e) => setPrice(e.target.value)} readOnly={locked} /></label>
          <output className="till-total">Total {total === null ? '—' : cop(total)}</output>
          {!cashAvailable && <p role="status">El efectivo aún no está habilitado.</p>}
          <Result result={result} />
          <button className="mode-button" disabled={!cashAvailable || !customer || !formatId || !total || pending}>
            {pending ? 'Confirmando…' : retry ? 'Reintentar cobro' : 'Confirmar efectivo'}
          </button>
        </form>}
      </div>
    </div>
  );
}
