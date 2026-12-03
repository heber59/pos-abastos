import { validateId } from '../../domain/identifier';
import { createOpaqueToken, hashToken } from '../../domain/opaque-token';
import type {
  BusinessInvitation, InvitationRecipient, PostgresBusinessInvitations,
} from './postgres-business-invitations';
import type { PlatformOperator, PostgresPlatformOperator } from './postgres-platform-operator';

export interface InvitationDelivery {
  deliver(message: BusinessInvitation & { readonly invitationUrl: string }): Promise<void>;
}

export const invitationEmailPattern = /^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/u;

export class InvitationAuthorizationError extends Error {
  constructor() {
    super('La invitación requiere una sesión de operador de plataforma');
    this.name = 'InvitationAuthorizationError';
  }
}

export class InvitationDeliveryError extends Error {
  constructor(readonly invitationId: string) {
    super('La invitación quedó registrada, pero no se confirmó la entrega. Usa reenviar.');
    this.name = 'InvitationDeliveryError';
  }
}

export class BusinessInvitationService {
  private readonly origin: string;

  constructor(
    private readonly sessions: Pick<PostgresPlatformOperator, 'resolve'>,
    private readonly invitations: Pick<PostgresBusinessInvitations, 'invite' | 'resend' | 'revoke' | 'accept'>,
    private readonly delivery: InvitationDelivery,
    trustedWebBase: string,
  ) {
    const url = new URL(trustedWebBase);
    const local = url.protocol === 'http:' && url.hostname === '127.0.0.1';
    if ((url.protocol !== 'https:' && !local) || url.username || url.password) {
      throw new RangeError('La base web debe usar HTTPS o HTTP local en 127.0.0.1 y carecer de credenciales');
    }
    this.origin = url.origin;
  }

  async invite(
    sessionToken: string,
    input: { readonly businessId: string; readonly businessName: string; readonly email: string; readonly expiresAt: Date },
  ): Promise<BusinessInvitation> {
    const operator = await this.requireOperator(sessionToken);
    const businessId = validateId(input.businessId);
    if (typeof input.businessName !== 'string' || !input.businessName.trim()) {
      throw new RangeError('El nombre del negocio es obligatorio');
    }
    const recipient = readRecipient(input.email, input.expiresAt);
    const token = createOpaqueToken();
    const invitation = await this.invitations.invite(operator, businessId, input.businessName.trim(), recipient, hashToken(token));
    return this.deliver(invitation, token);
  }

  async resend(
    sessionToken: string, businessId: string, email: string, expiresAt: Date,
  ): Promise<BusinessInvitation | null> {
    const operator = await this.requireOperator(sessionToken);
    const recipient = readRecipient(email, expiresAt);
    const token = createOpaqueToken();
    const invitation = await this.invitations.resend(operator, validateId(businessId), recipient, hashToken(token));
    return invitation === null ? null : this.deliver(invitation, token);
  }

  async revoke(sessionToken: string, businessId: string): Promise<boolean> {
    const operator = await this.requireOperator(sessionToken);
    return this.invitations.revoke(operator, validateId(businessId));
  }

  private async requireOperator(sessionToken: string): Promise<PlatformOperator> {
    const operator = await this.sessions.resolve(sessionToken);
    if (operator?.scope !== 'platform') throw new InvitationAuthorizationError();
    return operator;
  }

  private async deliver(invitation: BusinessInvitation, token: string): Promise<BusinessInvitation> {
    const url = new URL('/invitacion', this.origin);
    url.hash = new URLSearchParams({ token }).toString();
    try {
      await this.delivery.deliver({ ...invitation, invitationUrl: url.toString() });
    } catch {
      throw new InvitationDeliveryError(invitation.invitationId);
    }
    return invitation;
  }

  async accept(token: string, login: string, password: string): Promise<string | null> {
    if (!await this.invitations.accept(token, login, password)) return null;
    return new URL('/acceso', this.origin).toString();
  }
}

function readRecipient(email: string, expiresAt: Date): InvitationRecipient {
  if (typeof email !== 'string' || !invitationEmailPattern.test(email.trim()) || email.trim().length > 254) {
    throw new RangeError('Indica un correo válido para la invitación');
  }
  if (!(expiresAt instanceof Date) || !Number.isFinite(expiresAt.getTime())) {
    throw new RangeError('Indica un vencimiento válido para la invitación');
  }
  return { email: email.trim(), expiresAt: expiresAt.toISOString() };
}
