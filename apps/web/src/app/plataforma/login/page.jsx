import { redirect } from 'next/navigation';

export default function PlatformLoginRedirect() {
  redirect('/acceso?operador=1');
}
