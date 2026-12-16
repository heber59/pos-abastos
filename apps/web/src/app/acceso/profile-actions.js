'use server';

import { accessRequest, sessionCookie } from '../../features/access/server';
import { revalidatePath } from 'next/cache';

export async function renameProfile(_, data) {
  const { token } = await sessionCookie();
  const result = await accessRequest('perfil', { token, method:'POST', input:{ name:data.get('name') } });
  if (!result?.ok) return 'No se pudo actualizar el nombre.';
  revalidatePath('/', 'layout');
  return 'Nombre actualizado.';
}

export async function sendLink(_, data) {
  const { token } = await sessionCookie();
  const result = await accessRequest('enlace', { token, method:'POST', timeout:20000,
    input:{ email:data.get('email') ?? '', password:data.get('password') } });
  if (result?.status === 503) return 'El envío de correo no está disponible.';
  return result?.ok ? 'Revisa tu correo. Usa el último enlace en las próximas dos horas.'
    : 'No se pudo enviar el enlace. Revisa tus datos o inténtalo más tarde.';
}

export async function changePassword(key, data) {
  const result = await accessRequest('clave', { method:'POST', input:{ token:key,password:data.get('password') } });
  if (!result?.ok) return false;
  (await sessionCookie()).clear();
  return true;
}
