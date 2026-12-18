'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sellerAreas } from '../features/access/seller-permissions';



export function BusinessNavigation({ administrator, permissions, transfers, children, brand }) {
  const [open, toggle] = useState(true);
  const pathname = usePathname();
  const items = sellerAreas.filter(({ id }) => (administrator ? id !== 'stock' : permissions?.includes(id))
    && (id !== 'transfers' || transfers));

  return (
    <aside className="business-sidebar">
      {open && brand?.name && <strong className="business-brand">
        {/^data:image\/(jpeg|png|webp);base64,/.test(brand.logoReference) &&
          <img src={brand.logoReference} alt="" />}
        {brand.name}
      </strong>}
      {open && <nav aria-label="Menú del negocio">
        {items.map(({ href, label }) => {
          const active = href === pathname || (href === '/caja' && pathname.startsWith('/caja/ventas/'));
          return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
        })}
      </nav>}
      <div id="exit-fullscreen" />
      <button type="button" className="sidebar-toggle" aria-expanded={open}
        aria-label={open ? 'Contraer menú' : 'Expandir menú'} onClick={() => toggle(!open)}>
        {open && <span>Contraer</span>}
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 6l-6 6 6 6" />
        </svg>
      </button>
      {open && children}
    </aside>
  );
}
