import { smtpEmail } from '../email/smtp';
import type { InvitationDelivery } from './business-invitation-service';

export function smtpInvitationDelivery(env: NodeJS.ProcessEnv): InvitationDelivery | undefined {
  const send = smtpEmail(env);
  if (!send) return undefined;
  return {
    deliver({ email, businessName, invitationUrl, expiresAt }) {
      return send(email, 'Invitación para administrar tu negocio en POS Abastos',
        `Te invitaron a administrar ${businessName}.\n\nAcepta la invitación:\n${invitationUrl}\n\nVence: ${expiresAt} (UTC).`);
    },
  };
}
