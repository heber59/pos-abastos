'use client';

import { useActionState } from 'react';
import { sendReceiptEmail } from './email-action';

export function EmailReceipt({ id, email, available, purchase = false }) {
  const [result, send, pending] = useActionState(sendReceiptEmail.bind(null, id, purchase), null);
  const unavailable = !email ? 'El cliente no tiene un correo válido registrado.'
    : !available ? 'El envío de correos no está configurado.' : '';
  return (
    <form action={send} className="receipt-email">
      {unavailable ? <p>{unavailable}</p> : <p>Correo del {purchase ? 'proveedor' : 'cliente'}: {email}</p>}
      <button className="mode-button" disabled={Boolean(unavailable || pending || result?.success)}>
        {pending ? 'Enviando…' : 'Enviar por correo'}
      </button>
      {result?.success && <p role="status">{result.success}</p>}
      {result?.error && <p role="alert" className="catalog-error">{result.error}</p>}
    </form>
  );
}
