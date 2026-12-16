import { redirect } from 'next/navigation';

export default function Returns() {
  redirect('/negocio/historial?tipo=venta&devolver=1');
}
