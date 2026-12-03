import { createTransport } from 'nodemailer';
import { invitationEmailPattern, type InvitationDelivery } from './business-invitation-service';

export function smtpInvitationDelivery(env: NodeJS.ProcessEnv): InvitationDelivery | undefined {
  const host = env.POS_SMTP_HOST?.trim();
  if (!host) return undefined;

  const from = env.POS_SMTP_FROM?.trim();
  const port = Number(env.POS_SMTP_PORT || '587');
  const mode = env.POS_SMTP_TLS || 'starttls';
  const user = env.POS_SMTP_USER;
  const pass = env.POS_SMTP_PASSWORD;
  if (!from || !invitationEmailPattern.test(from) || from.length > 254
    || !Number.isInteger(port) || port < 1 || port > 65535
    || (mode !== 'starttls' && mode !== 'implicit') || Boolean(user) !== Boolean(pass)) {
    throw new Error('La configuración SMTP de invitaciones no es válida.');
  }

  const transport = createTransport({
    host, port, secure: mode === 'implicit', requireTLS: mode === 'starttls',
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
    disableFileAccess: true, disableUrlAccess: true,
  });

  return {
    async deliver({ email, businessName, invitationUrl, expiresAt }) {
      if (!invitationEmailPattern.test(email) || email.length > 254) {
        throw new Error('El destinatario de la invitación no es válido.');
      }
      await transport.sendMail({
        from: { name: 'POS Abastos', address: from },
        to: { name: '', address: email },
        envelope: { from, to: [email] },
        subject: 'Invitación para administrar tu negocio en POS Abastos',
        text: `Te invitaron a administrar ${businessName}.\n\nAcepta la invitación:\n${invitationUrl}\n\nVence: ${expiresAt} (UTC).`,
      });
    },
  };
}
