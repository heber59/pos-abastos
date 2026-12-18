export const sellerAreas = [
  { id: 'sales', label: 'Ventas', href: '/caja', description: 'Consultar productos, buscar clientes y cobrar ventas.' },
  { id: 'customers', label: 'Clientes', href: '/clientes', description: 'Consultar el directorio y registrar fichas de clientes.' },
  { id: 'stock', label: 'Stock', href: '/caja/stock', description: 'Agregar stock y corregir únicamente sus propias entradas.' },

  { id: 'summary', href: '/negocio', label: 'Resumen' },
  { id: 'history', href: '/negocio/historial', label: 'Historial' },
  { id: 'returns', href: '/negocio/devoluciones', label: 'Devoluciones' },
  { id: 'products', href: '/negocio/productos', label: 'Productos' },
  { id: 'inventory', href: '/negocio/inventario', label: 'Inventario' },
  { id: 'payments', href: '/negocio/pagos', label: 'Medios de pago' },
  { id: 'profiles', href: '/negocio/vendedores', label: 'Perfiles', description: 'Administrar perfiles dentro de tus permisos.' },
  { id: 'transfers', href: '/negocio/traslados', label: 'Traslados' },
  { id: 'suppliers', href: '/negocio/proveedores', label: 'Proveedores' },
  { id: 'payables', href: '/negocio/cartera', label: 'Cartera' },
  { id: 'loans', href: '/negocio/prestamos', label: 'Préstamos' },
];

export const legacyAreas = ['sales', 'customers', 'stock'];

export function staffHome(session) {
  if (session.role === 'administrator') return '/negocio';
  return sellerAreas.find(({ id }) => session.permissions.includes(id))?.href ?? '/acceso';
}
