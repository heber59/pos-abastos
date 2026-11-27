'use client';

import { useState, useTransition } from 'react';
import { saveProduct } from './actions';

const unitLabels = { g: 'Gramos', unit: 'Unidades' };

function normalizeSearch(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim();
}

function emptyProduct() {
  return { name: '', baseUnit: 'g', formats: [] };
}

function newFormat() {
  return {
    id: crypto.randomUUID(),
    name: '',
    kind: 'fixed',
    factorToBase: '1',
    purchaseEnabled: true,
    saleEnabled: true,
  };
}

export default function CatalogEditor({ initialProducts }) {
  const [products, setProducts] = useState(initialProducts);
  const [draft, setDraft] = useState(emptyProduct);
  const [message, setMessage] = useState(null);
  const [unitChangeBlocked, setUnitChangeBlocked] = useState(false);
  const [search, setSearch] = useState('');
  const [pending, startTransition] = useTransition();

  const searchTerm = normalizeSearch(search);
  const visibleProducts = products.filter((product) =>
    normalizeSearch(product.name).includes(searchTerm) ||
    product.formats.some((format) => normalizeSearch(format.name).includes(searchTerm)),
  );

  function select(product) {
    setDraft(product);
    setMessage(null);
    setUnitChangeBlocked(false);
  }

  function updateFormat(id, changes) {
    setDraft((current) => ({
      ...current,
      formats: current.formats.map((format) => format.id === id ? { ...format, ...changes } : format),
    }));
  }

  function changeUnit(baseUnit) {
    if (draft.formats.length > 0) {
      setUnitChangeBlocked(true);
      return;
    }
    setUnitChangeBlocked(false);
    setDraft((current) => ({ ...current, baseUnit }));
  }

  function removeFormat(id) {
    const formats = draft.formats.filter((format) => format.id !== id);
    if (formats.length === 0) setUnitChangeBlocked(false);
    setDraft((current) => ({ ...current, formats }));
  }

  function submit(event) {
    event.preventDefault();
    setUnitChangeBlocked(false);
    setMessage(null);
    const { id, revision, name, baseUnit, formats } = draft;
    const input = {
      name,
      baseUnit,
      formats: formats.map(({ factorToBase, ...format }) => format.kind === 'fixed'
        ? { ...format, factorToBase }
        : format),
    };
    if (id) input.revision = revision;
    startTransition(async () => {
      const result = await saveProduct(id, input);
      if (result.error) {
        setMessage({ error: true, text: result.error });
        return;
      }
      setProducts((current) => id
        ? current.map((product) => product.id === id ? result.item : product)
        : [...current, result.item]);
      setDraft(result.item);
      setMessage({ error: false, text: id ? 'Producto actualizado.' : 'Producto creado.' });
    });
  }

  return (
    <div className="catalog-layout">
      <section className="demo-card" aria-labelledby="product-list-title">
        <h2 id="product-list-title">Productos</h2>
        <div className="catalog-fields">
          <label>Buscar por producto o formato
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
        </div>
        <p role="status">
          {products.length === 0 ? 'Aún no hay productos en esta demo.'
            : visibleProducts.length === 0 ? 'No encontramos productos con esa búsqueda.'
              : `${visibleProducts.length} de ${products.length} productos`}
        </p>
        <ul className="catalog-list">
          {visibleProducts.map((product) => (
            <li key={product.id}>
              <button type="button" disabled={pending} aria-pressed={draft.id === product.id}
                onClick={() => select(product)}>
                <strong>{product.name}</strong>
                <span>{unitLabels[product.baseUnit]} · {product.formats.length} formatos</span>
              </button>
            </li>
          ))}
        </ul>
        <button className="mode-button" type="button" disabled={pending}
          onClick={() => select(emptyProduct())}>Nuevo producto</button>
      </section>

      <section className="demo-card" aria-labelledby="product-editor-title">
        <h2 id="product-editor-title">{draft.id ? 'Editar producto' : 'Nuevo producto'}</h2>
        <form onSubmit={submit} className="catalog-form">
          <fieldset disabled={pending}>
            <legend>Datos del producto</legend>
            <div className="catalog-fields">
              <label>Nombre
                <input required value={draft.name} onChange={(event) => {
                  const name = event.target.value;
                  setDraft((current) => ({ ...current, name }));
                }} />
              </label>
              <label>Unidad base
                <select value={draft.baseUnit} onChange={(event) => changeUnit(event.target.value)}
                  aria-describedby={unitChangeBlocked ? 'catalog-unit-error' : undefined}>
                  <option value="g">Gramos</option>
                  <option value="unit">Unidades</option>
                </select>
              </label>
            </div>
            {unitChangeBlocked && (
              <p id="catalog-unit-error" className="catalog-message catalog-error" role="alert">
                <span aria-hidden="true">⚠ </span>
                No se cambió la unidad base. Quita todos los formatos, cambia la unidad y vuelve a
                agregarlos con las equivalencias que correspondan.
              </p>
            )}
          </fieldset>
          {draft.formats.map((format, index) => (
            <fieldset key={format.id} disabled={pending}>
              <legend>Formato {index + 1}</legend>
              <div className="catalog-fields">
                <label>Nombre del formato
                  <input required value={format.name} onChange={(event) => updateFormat(format.id, { name: event.target.value })} />
                </label>
                <label>Tipo
                  <select value={format.kind} onChange={(event) => updateFormat(format.id, { kind: event.target.value })}>
                    <option value="fixed">Fijo</option>
                    {draft.baseUnit === 'g' && <option value="variable-weight">Peso variable</option>}
                  </select>
                </label>
                {format.kind === 'fixed' && (
                  <label>Equivalencia en {draft.baseUnit === 'g' ? 'gramos' : 'unidades'}
                    <input required inputMode="decimal" value={format.factorToBase ?? ''}
                      onChange={(event) => updateFormat(format.id, { factorToBase: event.target.value })} />
                  </label>
                )}
              </div>
              <div className="catalog-actions">
                <label><input type="checkbox" checked={format.purchaseEnabled}
                  onChange={(event) => updateFormat(format.id, { purchaseEnabled: event.target.checked })} /> Compra</label>
                <label><input type="checkbox" checked={format.saleEnabled}
                  onChange={(event) => updateFormat(format.id, { saleEnabled: event.target.checked })} /> Venta</label>
                <button type="button" onClick={() => removeFormat(format.id)}>Quitar formato</button>
              </div>
            </fieldset>
          ))}
          <div className="catalog-actions">
            <button type="button" disabled={pending} onClick={() => {
              const format = newFormat();
              setDraft((current) => ({ ...current, formats: [...current.formats, format] }));
            }}>Agregar formato</button>
            <button className="mode-button" type="submit" disabled={pending}>
              {pending ? 'Guardando…' : 'Guardar producto'}
            </button>
          </div>
          {message && (
            <p className={message.error ? 'catalog-message catalog-error' : 'catalog-message'}
              role={message.error ? 'alert' : 'status'}>
              {message.error && <span aria-hidden="true">⚠ </span>}
              {message.text}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
