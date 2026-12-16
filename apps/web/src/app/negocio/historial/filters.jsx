'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function Filters({ types, values, returns, path }) {
  const router = useRouter();
  const timer = useRef();
  const filters = new URLSearchParams(values);
  useEffect(() => () => clearTimeout(timer.current), []);
  function apply(form, delay) {
    clearTimeout(timer.current);
    const query = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (value.trim()) query.set(key, value.trim());
    timer.current = setTimeout(() => router.replace(path + (query.size ? '?' + query : ''), { scroll:false }), delay);
  }
  return (
    <form className="demo-card" onChange={e => apply(e.currentTarget, e.target.type === 'text' ? 350 : 0)}
      onSubmit={e => { e.preventDefault(); apply(e.currentTarget, 0); }}>
        <div className="catalog-fields">
          {!returns && <label>Actividad
            <select name="tipo" defaultValue={filters.get('tipo') ?? ''}>
              <option value="">Todas</option>
              {types.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>}
          <label>Día en Colombia<input type="date" name="dia" defaultValue={filters.get('dia') ?? ''} /></label>
          <label>Identificación del cliente<input name="identificacion" maxLength={128} defaultValue={filters.get('identificacion') ?? ''} /></label>
          <label>Código del producto<input name="producto" maxLength={128} defaultValue={filters.get('producto') ?? ''} /></label>

          <button type="button" className="mode-button" style={{alignSelf:'end'}} onClick={e => {
            clearTimeout(timer.current);
            for (const field of e.currentTarget.form.elements) if (field.name) field.value = '';
            router.replace(path, { scroll:false });
          }}>Limpiar filtros</button>
        </div>
    </form>
  );
}
