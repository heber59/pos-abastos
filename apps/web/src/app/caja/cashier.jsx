'use client';

import { useActionState, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { confirmSale, createCustomer, findCustomer } from './actions';
import { requiredFields } from './required-fields';
import { cashTotal, cop, formatMoneyInput, moneyInputAmount, stockLabel } from './values';
import { prepareImage } from './preparacion/image';
import { TransferPhoto } from './transfer-photo';
import styles from './sale-fields.module.css';

export function Result({ result }) {
  return result?.error
    ? <p className="catalog-error" role="alert">{result.error}</p>
    : result?.success && <p role="status">{result.success}</p>;
}

function CustomerPicker({ onSelect, canCreateCustomer }) {
  const [result, search, pending] = useActionState(async (previous, form) => {
    const next = await findCustomer(previous, form);
    if (next.customers?.length === 1) onSelect(next.customers[0]);
    return next;
  }, null);
  const [documentNumber, setDocumentNumber] = useState('');
  const customers = result?.documentNumber === documentNumber.trim() ? result.customers : null;
  return (
    <section>
      <h2>Cliente</h2>
      <form action={search} className="till-fields" {...requiredFields}>
        <label>Cédula<input name="documentNumber" required maxLength={128} value={documentNumber}
          inputMode="numeric" pattern="[0-9]+" readOnly={pending}
          onChange={(e) => setDocumentNumber(e.target.value)} /></label>
        <button disabled={pending}>{pending ? 'Buscando…' : 'Buscar cliente'}</button>
        <Result result={result} />
      </form>
      {customers?.length > 0 && (
        <ul className="till-customers">{customers.map((customer) => (
          <li key={customer.id}><button onClick={() => onSelect(customer)}>{customer.name}</button></li>
        ))}</ul>
      )}
      {customers?.length === 0 && (canCreateCustomer
        ? <CustomerCreation key={result.documentNumber} documentNumber={result.documentNumber} onSelect={onSelect} />
        : <p role="status">No encontramos esa cédula. Pide al administrador que registre al cliente.</p>)}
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
    <form action={action} className="till-fields" {...requiredFields}>
      <p role="status">No encontramos esa cédula.</p>
      <label>Nombre<input name="name" required maxLength={128} /></label>
      <label>Correo<input name="email" type="email" required maxLength={254} /></label>
      <label>Contacto<input name="contact" type="tel" maxLength={128} /></label>
      <button disabled={pending}>{pending ? 'Guardando…' : 'Crear cliente'}</button>
      <Result result={result} />
    </form>
  );
}

export function Cashier({ products, paymentOptions, canCreateCustomer = true }) {
  const { cashAvailable, transferOptions } = paymentOptions;
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [product, setProduct] = useState(null);
  const [formatId, setFormat] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [priceMode, setPriceMode] = useState('unit');
  const [payment, setPayment] = useState(cashAvailable ? 'efectivo' : '');
  const [transferDestination, setTransferDestination] = useState('');
  const [transferPhoto, setTransferPhoto] = useState(null);
  const [saleId, setSaleId] = useState('');
  const [retry, setRetry] = useState(null);
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();
  const locked = pending || retry !== null;
  const normalizedPrice = moneyInputAmount(price);
  const negotiated = priceMode === 'total';
  const total = cashTotal(quantity, normalizedPrice, negotiated);
  const destinationId = payment === 'efectivo' && cashAvailable ? 'caja-efectivo'
    : payment === 'transferencia' && transferOptions.some(({ id }) => id === transferDestination)
      ? transferDestination : '';
  const formats = product?.formats.filter(({ kind, saleEnabled }) => kind === 'fixed' && saleEnabled) ?? [];
  function selectProduct(next) {
    setProduct(next);
    setFormat(next.formats.find(({ kind, saleEnabled }) => kind === 'fixed' && saleEnabled)?.id ?? '');
    setSaleId((current) => current || crypto.randomUUID());
  }

  function sell(event) {
    event.preventDefault();
    if (!retry && (!customer || !formatId || !destinationId || !total)) {
      setResult({ error: 'Ingresa una cantidad y un precio válidos.' });
      return;
    }
    const input = retry ?? new FormData(event.currentTarget);
    startTransition(async () => {
      if (!retry) {
        input.set(negotiated ? 'totalPrice' : 'unitPrice', normalizedPrice);
        if (payment === 'transferencia') {
          try {
            input.set('transferPhoto', await prepareImage(transferPhoto ?? input.get('transferPhoto')));
          } catch (error) {
            setResult({ error: error instanceof Error ? error.message : 'No se pudo preparar la foto.' });
            return;
          }
        }
      }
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
          : <CustomerPicker onSelect={setCustomer} canCreateCustomer={canCreateCustomer} />}
        {product && <form onSubmit={sell} className="till-fields" {...requiredFields}>
          <input type="hidden" name="saleId" value={saleId} />
          <input type="hidden" name="customerId" value={customer?.id ?? ''} />
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="destinationId" value={destinationId} />
          <label>Cantidad<input name="quantity" required inputMode="decimal" value={quantity}
            onChange={(e) => setQuantity(e.target.value)} readOnly={locked} /></label>
          <div className={styles.price}>
            <label>Formato de la cantidad<select name="formatId" value={formatId} onChange={(e) => setFormat(e.target.value)}
              required disabled={locked}>
              {formats.map((format) => <option key={format.id} value={format.id}>{format.name}</option>)}
            </select></label>
            <label>Aplicar precio<select value={priceMode} onChange={(e) => setPriceMode(e.target.value)} disabled={locked}>
              <option value="unit">Por formato</option>
              <option value="total">Total negociado</option>
            </select></label>
          </div>
          <label>{negotiated ? 'Total negociado' : 'Precio por formato'}
            <input required inputMode="decimal" value={price}
              onChange={(e) => setPrice(e.target.value)} readOnly={locked}
              onBlur={() => setPrice(formatMoneyInput)}
              onFocus={() => setPrice((value) => value.startsWith('$') ? moneyInputAmount(value).replace('.', ',') : value)} />
          </label>
          <output className="till-total">Total {total === null ? '—' : cop(total)}</output>
          <label>Medio de pago<select value={payment} onChange={(e) => {
            setPayment(e.target.value);
            setTransferPhoto(null);
          }}
            required disabled={locked}>
            <option value="">Selecciona un medio</option>
            <option value="efectivo" disabled={!cashAvailable}>Efectivo</option>
            <option value="transferencia" disabled={!transferOptions.length}>Transferencia</option>
          </select></label>
          {payment === 'transferencia' && (
            <>
              <label>Destino<select value={transferDestination} onChange={(e) => setTransferDestination(e.target.value)}
                required disabled={locked}>
                <option value="">Selecciona un destino</option>
                {transferOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select></label>
              <TransferPhoto photo={transferPhoto} onPhoto={setTransferPhoto} locked={locked} />
            </>
          )}
          {!cashAvailable && !transferOptions.length && <p role="status">El negocio aún no ha habilitado un medio de pago.</p>}
          <Result result={result} />
          <button className="mode-button" disabled={pending || (!retry && (!customer || !formatId
            || (!cashAvailable && !transferOptions.length)))}>
            {pending ? 'Confirmando…' : retry ? 'Reintentar cobro' : 'Confirmar cobro'}
          </button>
        </form>}
      </div>
    </div>
  );
}
