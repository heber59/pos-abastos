'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const administration = [
  { href: '/negocio', label: 'Resumen' },
  { href: '/negocio/logs', label: 'Logs' },
  { href: '/negocio/productos', label: 'Productos' },
  { href: '/negocio/inventario', label: 'Inventario' },
  { href: '/negocio/pagos', label: 'Medios de pago' },
];

export function BusinessNavigation({ administrator }) {
  const pathname = usePathname();
  const items = [
    { href: '/caja', label: 'Ventas' },
    { href: '/clientes', label: 'Clientes' },
    ...(administrator ? administration : [{ href: '/acceso', label: 'Mi sesión' }]),
  ];

  return (
    <aside className="business-sidebar">
      <nav aria-label="Menú del negocio">
        {items.map(({ href, label }) => {
          const active = href === pathname || (href === '/caja' && pathname.startsWith('/caja/ventas/'));
          return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
        })}
      </nav>
    </aside>
  );
}
