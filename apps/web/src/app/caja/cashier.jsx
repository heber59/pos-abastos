'use client';
import { Contact } from '../clientes/contact';

import { DataNotice } from '../../features/public-clients/data-notice';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { catalogLayout, filterProducts } from './grid-columns.mjs';
import { useRouter } from 'next/navigation';
import { confirmSale, createCustomer, findCustomer } from './actions';
import { requiredFields } from './required-fields';
import { sumAmounts, cashTotal, cop, editMoneyInput, formatMoneyInput, moneyInputAmount, stockLabel } from './values';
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
    <section className="sale-customer">
      <h2>Cliente</h2>
      <form action={search} className="till-fields" {...requiredFields}>
        <label><span>Identificación del cliente</span><input name="documentNumber" required maxLength={128} value={documentNumber}
          autoCapitalize="none" spellCheck={false} pattern="[\p{L}\p{Nd}]+" readOnly={pending}
          onChange={(e) => setDocumentNumber(e.target.value)} /></label>
        <button disabled={pending} aria-label="Buscar cliente">{pending ? '…' : 'Buscar'}</button>
        <Result result={result} />
      </form>
      {customers?.length > 0 && (
        <ul className="till-customers">{customers.map((customer) => (
          <li key={customer.id}><button onClick={() => onSelect(customer)}>{customer.name}</button></li>
        ))}</ul>
      )}
      {customers?.length === 0 && (canCreateCustomer
        ? <CustomerCreation key={result.documentNumber} documentNumber={result.documentNumber} onSelect={onSelect} />
        : <p role="status">No encontramos esa identificación. Pide al administrador que registre al cliente.</p>)}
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
      <p role="status">No encontramos esa identificación.</p>
      <DataNotice />
      <label>Nombre<input name="name" required maxLength={128} /></label>
      <label>Correo (opcional)<input name="email" type="email" maxLength={254} /></label>
      <Contact />
      <button disabled={pending}>{pending ? 'Guardando…' : 'Crear cliente'}</button>
      <Result result={result} />
    </form>
  );
}

export function Cashier({ products, paymentOptions, canCreateCustomer = true }) {
  const { cashAvailable, transferOptions } = paymentOptions;
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [lines, setLines] = useState([]);
  const [split, setSplit] = useState(false);
  const [cash, setCash] = useState('');
  const [transfer, setTransfer] = useState('');
  const [query, setQuery] = useState('');
  const grid = useRef(null);
  const visible = filterProducts(products, query);
  const { columns, rows } = catalogLayout(products.length);
  const [checkout, setCheckout] = useState(false);
  const panel = useRef(null);
  const back = useRef(null);
  const lastCard = useRef(null);

  useEffect(() => {
    if (!lastCard.current) return;
    const target = checkout ? back.current : lastCard.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: checkout ? 'start' : 'nearest' });
  }, [checkout]);

  const [payment, setPayment] = useState(cashAvailable ? 'efectivo' : '');
  const [transferDestination, setTransferDestination] = useState('');
  const [transferPhoto, setTransferPhoto] = useState(null);
  const [saleId, setSaleId] = useState('');
  const [retry, setRetry] = useState(null);
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();
  const locked = pending || retry !== null;
  const amounts = lines.map(l => cashTotal(l.quantity, moneyInputAmount(l.price)));
  const total = lines.length && amounts.every(Boolean) ? sumAmounts(amounts) : null;
  const destinationId = payment === 'efectivo' && cashAvailable ? 'caja-efectivo'
    : payment === 'transferencia' && transferOptions.some(({ id }) => id === transferDestination)
      ? transferDestination : '';
  function update(id, patch) {
    setLines(current => current.map(line => line.product.id === id ? { ...line, ...patch } : line));
  }

  function selectProduct(product) {
    setResult(null);
    setTransferPhoto(null);
    const formats = product.formats.filter(f => f.kind === 'fixed' && f.saleEnabled);
    setLines(current => current.some(l => l.product.id === product.id)
      ? current.filter(l => l.product.id !== product.id)
      : [...current, { product, formats, formatId: formats[0]?.id ?? '', price: '', quantity: '' }]);
    setSaleId(current => current || crypto.randomUUID());
  }

  function sell(event) {
    event.preventDefault();
    if (!retry && (lines.some(l => !l.formatId) || (!destinationId && !(customer && payment === 'credito')) || !total)) {
      setResult({ error: 'Ingresa una cantidad y un precio válidos.' });
      return;
    }
    if (!retry && payment === 'transferencia' && !transferPhoto) {
      setResult({ error: 'Toma la foto de la transferencia.' });
      return;
    }
    if (!retry && split) {
      const parts = [cash, transfer].map(p => cashTotal('1', moneyInputAmount(p)));
      if (!parts.every(Boolean) || sumAmounts(parts) !== total) {
        setResult({ error: 'Los dos montos deben ser positivos y sumar el total.' });
        return;
      }
    }
    const input = retry ?? new FormData(event.currentTarget);
    startTransition(async () => {
      if (!retry) {
        if (split) {
          input.set('cashAmount', moneyInputAmount(cash));
          input.set('transferAmount', moneyInputAmount(transfer));
        }
        if (payment === 'transferencia') {
          try {
            input.set('transferPhoto', await prepareImage(transferPhoto, 64));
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
    <div className="sale-steps"
      style={{ '--columns': columns, '--rows': rows }}>
      <section hidden={checkout} aria-label="Productos">
        {!products.length && <p>No hay productos disponibles.</p>}
        {products.length > 0 && <input type="search" className="sale-search" value={query}
          aria-label="Buscar por código o nombre" placeholder="Buscar por código o nombre"
          onChange={event => { setQuery(event.target.value); grid.current.scrollTop = 0; }} />}
        <div ref={grid} className="till-products">
          {!!products.length && !visible.length && <p role="status">Sin resultados. Prueba otro código o nombre.</p>}
          {visible.map((item) => (
            <button type="button" className="till-product" key={item.id}
              aria-pressed={lines.some(l => l.product.id === item.id)} onClick={event => {
                lastCard.current = event.currentTarget;
                selectProduct(item);
              }} disabled={locked}>
              {item.hasImage
                ? <img loading="lazy" src={'/caja/productos/' + encodeURIComponent(item.id) + '/imagen'} alt="" />
                : <span className="till-placeholder" aria-hidden="true">{item.name.slice(0, 2).toUpperCase()}</span>}
              <strong title={[item.name, item.code].filter(Boolean).join(' · ')}>{lines.some(l => l.product.id === item.id) && <span aria-hidden="true">✓ </span>}{item.name}{item.code && ' · ' + item.code}</strong>
              <span title={stockLabel(item)}>{stockLabel(item, true)}</span>
            </button>
          ))}
        </div>
        <button className="mode-button sell-selection" type="button" disabled={!lines.length || locked}
          onClick={() => setCheckout(true)}>
          Vender ({lines.length})
        </button>
      </section>
      <div ref={panel} className="demo-card till-panel" hidden={!checkout}>
        {checkout && <div className="sale-back">
          <button className="mode-button brand-secondary" type="button" ref={back} disabled={locked}
            onClick={() => setCheckout(false)}>← Productos</button>
          <strong>Productos ({lines.length})</strong>
        </div>}
        {customer
          ? <p className="selected-customer">Cliente: <strong>{customer.name}</strong> <button disabled={locked} onClick={() => {
              setCustomer(null);
              if (payment === 'credito') setPayment(cashAvailable ? 'efectivo' : '');
            }}>Cambiar</button></p>
          : <>
              {!locked && <CustomerPicker onSelect={setCustomer} canCreateCustomer={canCreateCustomer} />}
            </>}
        {checkout && <form onSubmit={sell} className="till-fields" {...requiredFields}>
          <input type="hidden" name="saleId" value={saleId} />
          <input type="hidden" name="customerId" value={customer?.id ?? ''} />
          <input type="hidden" name="destinationId" value={destinationId} />
          {lines.map(({ product, formats, formatId, quantity, price }, index) => (
            <section key={product.id} className="till-fields checkout-line">
              <strong>{product.name} · {stockLabel(product)}</strong>
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="totalPrice" value={moneyInputAmount(price)} />
              {!formats.length && <p role="alert">Sin presentaciones disponibles.</p>}
              <div className={styles.price}>
                <label>Cantidad<input name="quantity" required inputMode="decimal" value={quantity}
                  onChange={e => update(product.id, { quantity: e.target.value })} readOnly={locked} /></label>
                <label>Presentación<select name="formatId" value={formatId} required disabled={locked}
                  onChange={e => update(product.id, { formatId: e.target.value, price: '' })}>
                  {formats.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select></label>
              </div>
              <label className="sale-price">Precio total (COP)
                <input required inputMode="decimal" value={price} readOnly={locked}
                  aria-describedby={lines.length > 1 ? 'price-preview-' + index : undefined}
                  onChange={e => update(product.id, { price: e.target.value })}
                  onBlur={() => update(product.id, { price: formatMoneyInput(price) })}
                  onFocus={() => update(product.id, { price: editMoneyInput(price) })} />
              </label>
              {lines.length > 1 && (
                <output className="price-preview" id={'price-preview-' + index} aria-label={'Valor de ' + product.name}>
                  {moneyInputAmount(price) ? cop(moneyInputAmount(price)) : '—'}
                </output>
              )}
            </section>
          ))}
          <output className="till-total">Total {total ? cop(total) : '—'}</output>
          {cashAvailable && transferOptions.length > 0 && <label className="split-payment">
            <input type="checkbox" checked={split} disabled={locked}
              onChange={e => {
                setSplit(e.target.checked);
                setPayment(e.target.checked ? 'transferencia' : 'efectivo');
                setTransferPhoto(null);
              }} /> Múltiples medios de pago
          </label>}
          {split ? <>
            <label>Efectivo (COP)<input required inputMode="decimal" readOnly={locked} value={cash}
              onChange={e => setCash(e.target.value)} /></label>
            <label>Transferencia (COP)<input required inputMode="decimal" readOnly={locked} value={transfer}
              onChange={e => setTransfer(e.target.value)} /></label>
          </> : <label className="sale-method">Medio de pago<select value={payment} onChange={(e) => {
            setPayment(e.target.value);
            setTransferPhoto(null);
          }}
            required disabled={locked}>
            <option value="">Selecciona un medio</option>
            <option value="efectivo" disabled={!cashAvailable}>Efectivo</option>
            <option value="transferencia" disabled={!transferOptions.length}>Transferencia</option>
            {customer && <option value="credito">Préstamo al cliente</option>}
          </select></label>}
          {payment === 'credito' && customer && <>
            <label>Vencimiento<input type="date" name="dueDate" required readOnly={locked}
              min={new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date())} /></label>
            <small>El total quedará pendiente en Préstamos. No ingresará dinero a caja.</small>
          </>}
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
          <button className="mode-button" disabled={pending || (!retry && (lines.some(l => !l.formatId)
            || (!customer && !cashAvailable && !transferOptions.length)))}>
            {pending ? 'Confirmando…' : retry ? 'Reintentar venta' :
              payment === 'credito' ? 'Confirmar venta a crédito' : 'Confirmar cobro'}
          </button>
        </form>}
      </div>
    </div>
  );
}
