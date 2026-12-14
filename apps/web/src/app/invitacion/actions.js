'use server';

import { platformRequest } from '../../features/platform/server';

export async function acceptInvitation(_, form) {
  const token = form.get('token');
  const login = form.get('login');
  const password = form.get('password');
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return { error: 'La invitación no está disponible. Pide un nuevo enlace.' };
  }
  if (typeof login !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(login.trim())
    || typeof password !== 'string' || [...password.normalize('NFC')].length < 15
    || Buffer.byteLength(password) > 1024) {
    return { error: 'Revisa el usuario y escribe una contraseña de al menos 15 caracteres.' };
  }
  const result = await platformRequest('invitaciones/aceptar', {
    method: 'POST', input: { token, login: login.trim(), password },
  });
  if (result?.status === 429) return { error: 'Hay demasiados intentos. Espera un momento y vuelve a intentarlo.' };
  if (result?.status === 409) return { error: 'Ese usuario ya está registrado. Elige otro y vuelve a intentarlo.' };
  if (result?.status === 400) return { error: 'La invitación venció, fue revocada o ya se usó. Pide un nuevo enlace.' };
  return result?.status === 200 ? { accepted: true }
    : { error: 'No se pudo aceptar la invitación. Vuelve a intentarlo.' };
}
