'use client';

import { useRef, useState } from 'react';

export function Contact({ initial }) {
  const field = useRef(null);
  const [error, setError] = useState('');
  async function pick() {
    setError('');
    if (!navigator.contacts?.select) {
      setError('Este navegador no permite abrir contactos. Escribe el teléfono.');
      return;
    }
    try {
      const [person] = await navigator.contacts.select(['tel'], { multiple: false });
      if (field.current && person?.tel?.[0]) field.current.value = person.tel[0].slice(0, 128);
      else if (person) setError('El contacto no tiene teléfono.');
    } catch (e) {
      if (e.name !== 'AbortError') setError('No se pudo abrir la agenda. Escribe el teléfono.');
    }
  }
  return <div>
    <label>Contacto (opcional)<input ref={field} name="contact" type="tel" defaultValue={initial} maxLength={128} /></label>
    <button type="button" onClick={pick} aria-label="Abrir contactos">📇 Contactos</button>
    {error && <small role="status">{error}</small>}
  </div>;
}
