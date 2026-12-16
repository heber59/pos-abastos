'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sellerAreas } from '../features/access/seller-permissions';

const administration = [
  { href: '/negocio', label: 'Resumen' },
  { href: '/negocio/historial', label: 'Historial' },
  { href: '/negocio/devoluciones', label: 'Devoluciones' },
  { href: '/negocio/productos', label: 'Productos' },
  { href: '/negocio/inventario', label: 'Inventario' },
  { href: '/negocio/pagos', label: 'Medios de pago' },
  { href: '/negocio/vendedores', label: 'Vendedores' },
  { href: '/negocio/traslados', label: 'Traslados' },
  { href: '/negocio/proveedores', label: 'Proveedores' },
  { href: '/negocio/cartera', label: 'Cartera' },
  { href: '/negocio/prestamos', label: 'Préstamos' },
];

export function BusinessNavigation({ administrator, permissions, children }) {
  const pathname = usePathname();
  const items = administrator
    ? [...sellerAreas.slice(0, 2), ...administration]
    : sellerAreas.filter(({ id }) => permissions?.includes(id));

  return (
    <aside className="business-sidebar">
      <nav aria-label="Menú del negocio">
        {items.map(({ href, label }) => {
          const active = href === pathname || (href === '/caja' && pathname.startsWith('/caja/ventas/'));
          return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
        })}
      </nav>
      {children}
    </aside>
  );
}
