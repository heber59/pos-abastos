'use client';

import Image from 'next/image';
import { useState } from 'react';
import './client-wheel.css';

export function ClientWheel({ clients }) {
  const [paused, setPaused] = useState(false);
  const moves = clients.length > 1;
  const spacing = clients.length === 2 ? 0.25 : 1 / clients.length;
  return (
    <section className="public-clients demo-card" aria-labelledby="public-clients-title">
      <h2 id="public-clients-title">Nuestros clientes</h2>
      {clients.length === 0 ? <p>Próximamente compartiremos nuestros clientes.</p> : (
        <>
          {moves && <button type="button" className="mode-button client-wheel-control" onClick={() => setPaused((value) => !value)}>
            {paused ? 'Reanudar animación' : 'Pausar animación'}
          </button>}
          <ul className="client-wheel" data-motion={moves ? (paused ? 'paused' : 'running') : undefined}>
            {clients.map(({ name, logo }, index) => (
              <li key={name} className="client-wheel-card" style={{ '--wheel-offset': `${index * spacing}turn` }}>
                {logo && <Image src={logo} alt="" className="client-wheel-logo" />}
                <span>{name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
