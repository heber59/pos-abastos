import { createTransport } from 'nodemailer';

export type SendEmail = (email: string, subject: string, text: string) => Promise<void>;

export function validEmail(email: string | undefined): email is string {
  return Boolean(email && email.length <= 254 && /^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/u.test(email));
}

export function smtpEmail(env: NodeJS.ProcessEnv): SendEmail | undefined {
  const host = env.POS_SMTP_HOST?.trim();
  if (!host) return undefined;

  const from = env.POS_SMTP_FROM?.trim();
  const port = Number(env.POS_SMTP_PORT || '587');
  const mode = env.POS_SMTP_TLS || 'starttls';
  const user = env.POS_SMTP_USER;
  const pass = env.POS_SMTP_PASSWORD;
  if (!validEmail(from) || !Number.isInteger(port) || port < 1 || port > 65535
    || (mode !== 'starttls' && mode !== 'implicit') || Boolean(user) !== Boolean(pass)) {
    throw new Error('La configuración SMTP no es válida.');
  }

  const transport = createTransport({
    host, port, secure: mode === 'implicit', requireTLS: mode === 'starttls',
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  return async (email, subject, text) => {
    if (!validEmail(email)) throw new Error('El destinatario del correo no es válido.');
    await transport.sendMail({
      from: { name: 'POS Abastos', address: from },
      to: { name: '', address: email },
      envelope: { from, to: [email] },
      subject,
      text,
    });
  };
}
