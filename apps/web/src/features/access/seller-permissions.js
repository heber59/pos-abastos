export const sellerAreas = [
  { id: 'sales', label: 'Ventas', href: '/caja', description: 'Consultar productos, buscar clientes y cobrar ventas.' },
  { id: 'customers', label: 'Clientes', href: '/clientes', description: 'Consultar el directorio y registrar fichas de clientes.' },
  { id: 'stock', label: 'Stock', href: '/caja/stock', description: 'Agregar stock y corregir únicamente sus propias entradas.' },
];

export function staffHome(session) {
  if (session.role === 'administrator') return '/negocio';
  return sellerAreas.find(({ id }) => session.permissions.includes(id))?.href ?? '/acceso';
}
