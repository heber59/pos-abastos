'use client';

import { useId, useState } from 'react';

export function Password({ label, hint, current = false }) {
  const [show, setShow] = useState(false);
  const id = useId();
  return <div>
    <label htmlFor={id}>{label}</label>
    <div style={{display:'flex',alignItems:'center',gap:'0.25rem'}}>
      <input id={id} style={{minWidth:0,width:'100%'}} name="password" type={show ? 'text' : 'password'}
        required minLength={current ? 1 : 15} maxLength={1024}
        autoComplete={current ? 'current-password' : 'new-password'} aria-describedby={hint} />
      <button className="mode-button" type="button" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={show} onClick={() => setShow(!show)}>
        <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true">
          <path d="M2 12 Q12 -4 22 12 Q12 28 2 12Z" /><circle cx="12" cy="12" r="3" />
          {show && <path d="M3 3L21 21"/>}
        </svg>
      </button>
    </div>
  </div>;
}
