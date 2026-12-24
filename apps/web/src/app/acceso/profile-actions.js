'use server';

import { accessRequest, sessionCookie } from '../../features/access/server';
import { revalidatePath } from 'next/cache';

export async function saveProfile(_, data) {
  const { token } = await sessionCookie();
  const input = { name: data.get('name'), phone: data.get('phone'), description: data.get('description') ?? '' };
  if (data.has('photo')) input.photo = data.get('photo');
  const result = await accessRequest('perfil', { token, method: 'POST', input });
  if (!result?.ok) return 'No se pudo guardar. Revisa el nombre, el teléfono y la foto.';
  revalidatePath('/', 'layout');
  return 'Perfil actualizado.';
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
